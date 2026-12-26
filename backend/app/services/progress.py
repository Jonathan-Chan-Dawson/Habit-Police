"""Moves one character forward after a report or a mission."""

from datetime import date
from uuid import UUID

from psycopg import Connection

from app import rules
from app.config import Settings
from app.repositories import characters, events, reports


def advance(
    conn: Connection,
    user_id: UUID,
    character: dict,
    today: date,
    settings: Settings,
    *,
    seen: bool,
    practiced: bool,
    report_id: UUID | None,
    mission_id: UUID | None = None,
) -> dict | None:
    """Update a suspect's case or a recruit's streak. Returns a visible change, if there is one.

    `character` must come from characters.list_for_user, read before today's evidence or mission
    was saved. `seen` applies to suspects and `practiced` to recruits.
    """
    status, rank = character["status"], character["rank"]
    streak, clean_days = character["streak"], character["clean_days"]
    event = None
    if character["kind"] == "suspect":
        clean_days = (
            0
            if seen
            else reports.count_clean_days(
                conn,
                user_id,
                character["id"],
                character["last_seen"] or date.min,
                today,
                clean_days,
            )
        )
        status = rules.next_suspect_status(
            status,
            habit_seen=seen,
            clean_days=clean_days,
            contained_after=settings.contained_after_clean_days,
            closed_after=settings.closed_after_clean_days,
        )
        if status != character["status"]:
            event = status
    else:
        streak = rules.next_streak(
            streak,
            last_practice=character["last_practice"] or date.min,
            today=today,
            practiced=practiced,
        )
        rank = rules.next_rank(rank, streak)
        if rank != character["rank"]:
            event = "rank_up"
    updated = characters.update_progress(
        conn, character["id"], status=status, rank=rank, streak=streak, clean_days=clean_days
    )
    if event is None:
        return None
    events.insert(conn, user_id, character["id"], event, report_id=report_id, mission_id=mission_id)
    return {"event": event, "character": characters.get(conn, user_id, character["id"]) or updated}
