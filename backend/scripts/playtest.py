"""Local-only test clock. Run with python -m scripts.playtest, never from app.main."""

from datetime import datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from psycopg.conninfo import conninfo_to_dict
from pydantic import BaseModel, Field

from app.clock import get_now
from app.config import Settings, get_settings

LOOPBACK = {"localhost", "127.0.0.1", "::1"}


class DayChange(BaseModel):
    offset: int = Field(ge=0, le=3650)
    advance: Literal[0, 1, 7]


def install(app: FastAPI, settings: Settings) -> None:
    db = conninfo_to_dict(settings.database_url)
    if not settings.dev_mode or db.get("host") not in LOOPBACK or db.get("hostaddr"):
        raise RuntimeError("Playtesting requires DEV_MODE and a loopback database.")

    offset = 0

    def check(request: Request) -> None:
        if (
            not request.client
            or request.client.host not in LOOPBACK
            or request.url.hostname not in LOOPBACK
            or request.headers.get("origin") not in settings.cors_origin_list
            or request.headers.get("x-playtest") != "1"
        ):
            raise HTTPException(403)

    @app.get("/dev/clock", include_in_schema=False)
    async def read_clock(request: Request):
        check(request)
        return {"offset": offset}

    @app.post("/dev/clock", include_in_schema=False)
    async def change_clock(request: Request, change: DayChange):
        nonlocal offset
        check(request)
        # A stale tab or a repeated request must not advance twice.
        if change.offset != offset:
            raise HTTPException(409, "Refresh the test date.")
        offset = min(offset + change.advance, 3650) if change.advance else 0
        return {"offset": offset}

    async def test_now(request: Request) -> datetime:
        now = get_now()
        if not offset or request.headers.get("authorization"):
            return now
        # Add calendar days in the submitted zone, even across a DST boundary.
        # Invalid input is still rejected by the normal request model.
        body = await request.json()
        zone = body.get("timezone", "UTC") if isinstance(body, dict) else "UTC"
        try:
            return now.astimezone(ZoneInfo(zone)) + timedelta(days=offset)
        except (KeyError, ValueError, TypeError):
            return now

    app.dependency_overrides[get_now] = test_now


if __name__ == "__main__":
    from app.main import app

    install(app, get_settings())
    uvicorn.run(app, host="127.0.0.1", port=8000)
