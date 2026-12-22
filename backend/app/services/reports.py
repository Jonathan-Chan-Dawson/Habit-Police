"""The report flow: AI analysis, then evidence, leads and characters in one transaction."""

import re
from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from psycopg import Connection

from app import rules
from app.ai.client import HabitAI
from app.ai.models import DetectedHabit, ReportAnalysis
from app.config import Settings
from app.db import lock_user, transaction
from app.repositories import characters, events, leads, reports
from app.schemas import ReportCreate

SAFETY_REPLY = (
    "Thank you for telling me. That sounds really hard, and you don't have to carry it alone. "
    "Please reach out to someone you trust. If you might be in danger, contact your local "
    "emergency services or a crisis line now."
)
DEFAULT_REPLY = "Report filed, Detective. Thanks for checking in."


def submit_report(
    user_id: UUID,
    body: ReportCreate,
    ai: HabitAI,
    settings: Settings,
    now: datetime,
    idempotency_key: str | None = None,
) -> tuple[dict, bool]:
    """Return the result and whether it is a replay of an earlier request with the same key."""
    today = now.astimezone(ZoneInfo(body.timezone)).date()

    # No connection is held during the slow AI call. If the call fails nothing is saved, so the
    # app can safely send the same report again.
    with transaction() as conn:
        if saved := _saved(conn, user_id, body, idempotency_key):
            return saved, True
        payload = _ai_payload(conn, user_id, body, today)
    analysis = ai.analyze_report(payload)

    with transaction() as conn:
        lock_user(conn, user_id)
        # Another request with the same key may have finished during the AI call.
        if saved := _saved(conn, user_id, body, idempotency_key):
            return saved, True
        if analysis.safety_flag:
            result = _save_flagged(conn, user_id, body, analysis, today, idempotency_key)
        else:
            result = _save_analyzed(conn, user_id, body, analysis, today, settings, idempotency_key)
        reports.save_result(conn, result["report_id"], result)
        return result, False


def _saved(conn: Connection, user_id: UUID, body: ReportCreate, key: str | None) -> dict | None:
    if key is None:
        return None
    report = reports.get_by_idempotency_key(conn, user_id, key)
    if report is None:
        return None
    if (report["text"], report["mood"]) != (body.text, body.mood):
        raise HTTPException(409, "This Idempotency-Key was already used for a different report")
    return report["result"]


def _ai_payload(conn: Connection, user_id: UUID, body: ReportCreate, today: date) -> dict:
    fields = ("id", "habit_key", "label", "kind")
    return {
        "today_report": {"date": today, "mood": body.mood, "text": body.text},
        "known_leads": [
            {field: lead[field] for field in fields} for lead in leads.list_for_user(conn, user_id)
        ],
        "known_characters": [
            {
                "id": character["id"],
                "habit_key": character["habit_key"],
                "label": character["title"],
                "kind": "bad" if character["kind"] == "suspect" else "good",
            }
            for character in characters.list_for_user(conn, user_id)
        ],
        "recent_reports": reports.recent_for_ai(conn, user_id),
    }


def _save_flagged(
    conn: Connection,
    user_id: UUID,
    body: ReportCreate,
    analysis: ReportAnalysis,
    today: date,
    idempotency_key: str | None,
) -> dict:
    """Keep the report and nothing else: no evidence and no effect on any character."""
    report = reports.insert(
        conn,
        user_id,
        text=body.text,
        mood=body.mood,
        response_type="reply_only",
        ai_reply=analysis.reply.strip() or SAFETY_REPLY,
        report_date=today,
        safety_flag=True,
        idempotency_key=idempotency_key,
    )
    return _result(report, [], [], [])


def _save_analyzed(
    conn: Connection,
    user_id: UUID,
    body: ReportCreate,
    analysis: ReportAnalysis,
    today: date,
    settings: Settings,
    idempotency_key: str | None,
) -> dict:
    cast = characters.list_for_user(conn, user_id)
    found = _resolve_habits(conn, user_id, body.text, analysis.habits, cast, today, settings)

    response_type = analysis.response_type
    if response_type != "mission_update":
        response_type = "evidence_added" if found else "reply_only"
    report = reports.insert(
        conn,
        user_id,
        text=body.text,
        mood=body.mood,
        response_type=response_type,
        ai_reply=analysis.reply.strip() or DEFAULT_REPLY,
        report_date=today,
        idempotency_key=idempotency_key,
    )

    newly_ready = []
    for lead, habit, quote in found.values():
        leads.add_evidence(conn, lead["id"], report["id"], quote)
        refreshed = refresh_lead(conn, lead["id"], settings.ready_threshold_days)
        if refreshed["status"] == "ready" and lead["status"] != "ready":
            title = "Suspect found!" if habit.kind == "bad" else "Recruit found!"
            newly_ready.append({**refreshed, "announcement": title})

    updates = _update_characters(conn, user_id, report["id"], cast, set(found), today, settings)
    habits = [
        {
            "lead_id": lead["id"],
            "habit_key": lead["habit_key"],
            "label": lead["label"],
            "kind": lead["kind"],
            "quote": quote,
            "confidence": habit.confidence,
        }
        for lead, habit, quote in found.values()
    ]
    return _result(report, habits, newly_ready, updates)


def _resolve_habits(
    conn: Connection,
    user_id: UUID,
    text: str,
    habits: list[DetectedHabit],
    cast: list[dict],
    today: date,
    settings: Settings,
) -> dict[UUID, tuple[dict, DetectedHabit, str]]:
    """Check the AI's habits and attach each one to a lead. At most one entry per lead."""
    known = leads.list_for_user(conn, user_id)
    by_id = {str(lead["id"]): lead for lead in known}
    # The AI may refer to a habit by its character's id instead of its lead's id.
    by_id |= {str(c["id"]): by_id[str(c["lead_id"])] for c in cast}
    by_key = {(lead["habit_key"], lead["kind"]): lead for lead in known}

    found: dict[UUID, tuple[dict, DetectedHabit, str]] = {}
    for habit in habits:
        key = normalize_key(habit.habit_key)
        quote = find_quote(text, habit.quote)
        if habit.confidence < settings.min_confidence or not key or quote is None:
            continue
        lead = by_id.get((habit.matches_existing_id or "").strip().lower())
        if lead is None or lead["kind"] != habit.kind:
            lead = by_key.get((key, habit.kind))
        if lead is None:
            lead = leads.insert(
                conn, user_id, habit_key=key, label=habit.label, kind=habit.kind, day=today
            )
            by_key[(key, habit.kind)] = lead
        found.setdefault(lead["id"], (lead, habit, quote))
    return found


def refresh_lead(conn: Connection, lead_id: UUID, threshold: int) -> dict:
    lead = leads.refresh_counts(conn, lead_id)
    days = rules.qualifying_days(
        ((e["report_date"], e["created_at"]) for e in leads.list_evidence(conn, lead_id)),
        lead["dismissed_at"],
    )
    status = rules.next_lead_status(lead["status"], days, threshold)
    return lead if status == lead["status"] else leads.set_status(conn, lead_id, status)


def _update_characters(
    conn: Connection,
    user_id: UUID,
    report_id: UUID,
    cast: list[dict],
    seen_lead_ids: set[UUID],
    today: date,
    settings: Settings,
) -> list[dict]:
    updates = []
    for character in cast:
        seen = character["lead_id"] in seen_lead_ids
        status, rank = character["status"], character["rank"]
        streak, clean_days = character["streak"], character["clean_days"]
        event = None
        if character["kind"] == "suspect":
            clean_days = (
                0
                if seen
                else reports.count_clean_days(
                    conn, user_id, character["created_at"], character["last_seen"]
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
            # `cast` was read before today's evidence, so last_seen is the previous practice.
            streak = rules.next_streak(
                streak, last_practice=character["last_seen"], today=today, practiced=seen
            )
            rank = rules.next_rank(rank, streak)
            if rank != character["rank"]:
                event = "rank_up"
        updated = characters.update_progress(
            conn, character["id"], status=status, rank=rank, streak=streak, clean_days=clean_days
        )
        if event:
            events.insert(conn, user_id, character["id"], event, report_id=report_id)
            updates.append({"event": event, "character": updated})
    return updates


def _result(report: dict, habits: list, newly_ready: list, updates: list) -> dict:
    return {
        "report_id": report["id"],
        "reply": report["ai_reply"],
        "response_type": report["response_type"],
        "safety_flag": report["safety_flag"],
        "habits_found": habits,
        "newly_ready_leads": newly_ready,
        "character_updates": updates,
    }


def normalize_key(key: str) -> str:
    return re.sub(r"[\W_]+", "_", key.casefold()).strip("_")


def find_quote(text: str, quote: str) -> str | None:
    """Return the report's own words matching `quote`, or None if the AI made them up.

    Differences in case, spacing and curly quotes are tolerated.
    """
    words = quote.strip(' \t\r\n"“”.…').split()
    if not words:
        return None
    pattern = r"\s+".join(re.escape(word) for word in words)
    pattern = re.sub("['‘’]", "['‘’]", pattern)
    pattern = re.sub('["“”]', '["“”]', pattern)
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(0) if match else None
