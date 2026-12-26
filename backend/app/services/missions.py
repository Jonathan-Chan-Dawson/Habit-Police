"""Missions: starting one, finishing one, and what a result changes."""

from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from psycopg import Connection

from app.config import Settings
from app.db import lock_user, transaction
from app.repositories import characters, events, missions
from app.schemas import MissionAcceptance, MissionCreate, MissionResultBody
from app.services import progress


def approve(user_id: UUID, body: MissionCreate, key: str) -> dict:
    """Only an explicit approval creates a plan. Suggestions never touch the queue."""
    with transaction() as conn:
        lock_user(conn, user_id)
        existing = missions.approved(conn, user_id, key)
        if existing:
            if (existing["plan"], existing["text"], existing["minutes"]) != (
                body.plan.model_dump(mode="json"),
                body.text,
                body.minutes,
            ):
                raise HTTPException(409, "Approval key already used")
            return existing
        owned = {c["id"] for c in characters.list_for_user(conn, user_id)}
        if not owned.issuperset(body.plan.people):
            raise HTTPException(404, "Character not found")
        return missions.create_plan(conn, user_id, body, key)


def control(user_id: UUID, mission_id: UUID, action: str, today: date) -> dict:
    with transaction() as conn:
        lock_user(conn, user_id)
        mission = _get(conn, user_id, mission_id)
        if (
            action == "skip"
            and mission["status"] == "done"
            and not mission["cancelled"]
            and mission["result"] is None
        ):
            return mission
        if action == "cancel" and mission["cancelled"]:
            return mission
        if mission["status"] != "open" or (
            mission["plan"] is None and action not in {"pause", "resume"}
        ):
            raise HTTPException(409, "This mission does not support that action")
        if action != "cancel" and not mission["started_at"]:
            raise HTTPException(409, "Start the mission first")
        updated = missions.control(conn, mission_id, action, today)
        # The lock and the completed-state check above make retries a no-op.
        # Skipping records the completion, never a rating or progression.
        if action == "skip" and mission["character_id"] is not None:
            events.insert(
                conn, user_id, mission["character_id"], "mission_done", mission_id=mission_id
            )
        return updated


def start(user_id: UUID, mission_id: UUID) -> dict:
    with transaction() as conn:
        mission = _get(conn, user_id, mission_id)
        if mission["status"] == "done":
            raise HTTPException(409, "This mission already has a result")
        return missions.start(conn, mission_id)


def accept(user_id: UUID, character_id: UUID, body: MissionAcceptance) -> dict:
    """Make a suggested mission the open one. The mission it replaces goes back in the queue."""
    with transaction() as conn:
        lock_user(conn, user_id)
        if characters.get(conn, user_id, character_id) is None:
            raise HTTPException(404, "Character not found")
        current = missions.get_open(conn, character_id)
        if current:
            if current["text"] == body.text:  # a double tap
                return current
            if current["started_at"]:
                raise HTTPException(409, "Finish the mission you started first")
            missions.requeue(conn, current["id"])
        return missions.insert(conn, user_id, character_id, body.text, body.minutes)


def record_result(
    user_id: UUID, mission_id: UUID, body: MissionResultBody, settings: Settings, now: datetime
) -> dict:
    today = now.astimezone(ZoneInfo(body.timezone)).date()
    with transaction() as conn:
        lock_user(conn, user_id)
        mission = _get(conn, user_id, mission_id)
        if mission["plan"] and not mission["started_at"]:
            raise HTTPException(409, "Start the mission first")
        if mission["paused_at"]:
            raise HTTPException(409, "Resume first")
        updates = []
        if mission["status"] == "done":
            if mission["result"] != body.result:
                raise HTTPException(409, "This mission already has a result")
        else:
            mission, updates = finish(conn, user_id, mission, body.result, today, settings)
        return {
            **mission,
            "next_mission": None
            if mission["plan"]
            else missions.get_open(conn, mission["character_id"]),
            "character_updates": updates,
        }


def finish(
    conn: Connection,
    user_id: UUID,
    mission: dict,
    result: str,
    today: date,
    settings: Settings,
    report_id: UUID | None = None,
) -> tuple[dict, list[dict]]:
    """Save the result, open the next mission and update the character if it worked.

    The caller must hold the user's lock.
    """
    character_id = mission["character_id"]
    if character_id is None:
        return missions.finish(conn, mission["id"], result, today), []
    # Read before saving, so last_practice is still the previous practice.
    character = next(c for c in characters.list_for_user(conn, user_id) if c["id"] == character_id)
    done = missions.finish(conn, mission["id"], result, today)
    events.insert(
        conn,
        user_id,
        character_id,
        "mission_done",
        report_id=report_id,
        mission_id=mission["id"],
        result=result,
    )
    if mission["plan"] is None:
        missions.open_next(conn, user_id, character_id)
    if result != "worked":
        return done, []
    update = progress.advance(
        conn,
        user_id,
        character,
        today,
        settings,
        seen=False,
        practiced=True,
        mission_id=mission["id"],
        report_id=report_id,
    )
    return done, [update] if update else []


def _get(conn: Connection, user_id: UUID, mission_id: UUID) -> dict:
    mission = missions.get_for_update(conn, user_id, mission_id)
    if mission is None:
        raise HTTPException(404, "Mission not found")
    return mission
