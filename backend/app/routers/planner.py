from typing import Any

from fastapi import APIRouter, HTTPException, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field

from app.auth import UserId
from app.db import lock_user, transaction

router = APIRouter(prefix="/planner", tags=["planner"])


class Backup(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: int = Field(ge=0, strict=True)
    snapshot: dict[str, Any]


@router.get("")
def read_backup(user_id: UserId, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    with transaction() as conn:
        row = conn.execute(
            "select revision, snapshot from public.planner_backups where user_id = %s",
            (user_id,),
        ).fetchone()
        return row or {"revision": 0, "snapshot": None}


@router.post("")
def save_backup(body: Backup, user_id: UserId):
    if len(body.model_dump_json().encode()) > 4_000_000:
        raise HTTPException(413, "Planner too large")
    if not all(isinstance(body.snapshot.get(k), dict) for k in ("journal", "routines")):
        raise HTTPException(422, "Missing planner data")
    with transaction() as conn:
        lock_user(conn, user_id)
        current = conn.execute(
            "select revision from public.planner_backups where user_id = %s", (user_id,)
        ).fetchone()
        if body.revision != (current["revision"] if current else 0):
            raise HTTPException(409, "Reload the latest planner before saving")
        conn.execute(
            """insert into public.planner_backups (user_id, revision, snapshot)
               values (%s, %s, %s)
               on conflict (user_id) do update set revision = excluded.revision,
               snapshot = excluded.snapshot, updated_at = now()""",
            (user_id, body.revision + 1, Jsonb(body.snapshot)),
        )
        return {"revision": body.revision + 1}
