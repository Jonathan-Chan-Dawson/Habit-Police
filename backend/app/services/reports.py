"""The report flow: AI analysis, then evidence, leads and characters in one transaction."""

import re
from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from psycopg import Connection

from app import rules
from app.ai.client import HabitAI
from app.ai.evidence import current_observations, explicit_pattern, find_quote, mentions_history
from app.ai.models import DetectedHabit, MissionOutcome, ReportAnalysis, clean_question
from app.config import Settings
from app.db import lock_user, transaction
from app.repositories import characters, leads, missions, reports
from app.schemas import ReportCreate
from app.services import missions as mission_service
from app.services import progress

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
    if mentions_history(body.text):
        analysis.habits = current_observations(body.text, analysis.habits)
        # Mission outcomes lack source quotes. Require an explicit review instead.
        analysis.mission_results = []
        if not analysis.habits:
            analysis.is_report = False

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


def log_observation(
    user_id: UUID,
    character_id: UUID,
    today: date,
    settings: Settings,
    *,
    incident: bool,
    key: str | None = None,
) -> dict:
    """A deliberate check-in targets one owned lead without model interpretation."""
    kind = "suspect" if incident else "recruit"
    with transaction() as conn:
        lock_user(conn, user_id)
        member = next(
            (
                c
                for c in characters.list_for_user(conn, user_id, kind)
                if c["id"] == character_id and not c["archived"]
            ),
            None,
        )
        if not member:
            raise HTTPException(404, "Character not found")
        label = member["title"]
        prefix = "Jail sighting" if incident else "Academy practice"
        body = ReportCreate(text=f"{prefix}: {label}")
        # A lost acknowledgment may be retried after midnight. Replay before checking the date.
        operation = f"check:{character_id}:{key}" if key else None
        saved = _saved(conn, user_id, body, operation)
        if saved is not None:
            return saved
        # A worked training mission can already have earned XP. An actual
        # observation is still valid. next_streak and practice_dates deduplicate it.
        if member["last_seen"] and member["last_seen"] >= today:
            raise HTTPException(409, "Already recorded today")
        habit = DetectedHabit(
            habit_key=member["habit_key"],
            kind="bad" if incident else "good",
            quote=label,
            label=label,
            matches_existing_id=str(member["lead_id"]),
            confidence=1,
        )
        analysis = ReportAnalysis(
            habits=[habit],
            reply="Sighting filed. A fresh start is always available."
            if incident
            else "Practice logged. Badge polished.",
            safety_flag=False,
            response_type="evidence_added",
        )
        result = _save_analyzed(conn, user_id, body, analysis, today, settings, operation)
        reports.save_result(conn, result["report_id"], result)
        return result


def count_report(user_id: UUID, report_id: UUID, ai: HabitAI, settings: Settings) -> dict:
    """The user says a message was a report after all. Read it again and count it for its day."""
    with transaction() as conn:
        report = _own_report(conn, user_id, report_id)
        if report["counts_as_day"]:
            return report["result"]
        body = ReportCreate(text=report["text"], mood=report["mood"])
        payload = _ai_payload(conn, user_id, body, report["report_date"], confirmed=report["id"])
    analysis = ai.analyze_report(payload)
    # The user has the last word, whatever the AI answers.
    analysis.is_report = True
    if mentions_history(body.text):
        analysis.habits = current_observations(body.text, analysis.habits)
        analysis.mission_results = []

    with transaction() as conn:
        lock_user(conn, user_id)
        # A double tap may have counted it during the AI call.
        report = _own_report(conn, user_id, report_id)
        if report["counts_as_day"]:
            return report["result"]
        day = report["report_date"]
        if analysis.safety_flag:
            result = _save_flagged(conn, user_id, body, analysis, day, None, report_id)
        else:
            result = _save_analyzed(conn, user_id, body, analysis, day, settings, None, report_id)
        reports.save_result(conn, report_id, result)
        return result


def _own_report(conn: Connection, user_id: UUID, report_id: UUID) -> dict:
    report = reports.get(conn, user_id, report_id)
    # Without a stored result it was counted before results were kept, so there is nothing to do.
    if report is None or (report["counts_as_day"] and report["result"] is None):
        raise HTTPException(404, "Report not found")
    return report


def _saved(conn: Connection, user_id: UUID, body: ReportCreate, key: str | None) -> dict | None:
    if key is None:
        return None
    report = reports.get_by_idempotency_key(conn, user_id, key)
    if report is None:
        return None
    if (report["text"], report["mood"]) != (body.text, body.mood):
        raise HTTPException(409, "This Idempotency-Key was already used for a different report")
    return report["result"]


def _ai_payload(
    conn: Connection, user_id: UUID, body: ReportCreate, today: date, confirmed: UUID | None = None
) -> dict:
    """`confirmed` is the id of an already saved message that the user wants counted."""
    fields = ("id", "habit_key", "label", "kind")
    return {
        "today_report": {
            "date": today,
            "mood": body.mood,
            "text": body.text,
            **({"confirmed": True} if confirmed else {}),
        },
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
        "open_missions": [
            {"id": m["id"], "character_id": m["character_id"], "text": m["text"]}
            for m in missions.list_for_user(conn, user_id, "open")
            if m["plan"] is None
        ],
        "recent_reports": reports.recent_for_ai(conn, user_id, exclude=confirmed),
    }


def _save_flagged(
    conn: Connection,
    user_id: UUID,
    body: ReportCreate,
    analysis: ReportAnalysis,
    today: date,
    idempotency_key: str | None,
    existing_id: UUID | None = None,
) -> dict:
    """Keep the report and nothing else: no evidence and no effect on any character."""
    report = _save_report(
        conn,
        user_id,
        body,
        existing_id,
        response_type="reply_only",
        ai_reply=analysis.reply.strip() or SAFETY_REPLY,
        report_date=today,
        safety_flag=True,
        idempotency_key=idempotency_key,
    )
    return _result(report, [], [], [], [])


def _save_analyzed(
    conn: Connection,
    user_id: UUID,
    body: ReportCreate,
    analysis: ReportAnalysis,
    today: date,
    settings: Settings,
    idempotency_key: str | None,
    existing_id: UUID | None = None,
) -> dict:
    cast = characters.list_for_user(conn, user_id)
    # A question or an old report is not news about today, whatever else the AI returned.
    counted = analysis.is_report
    detected = analysis.habits if counted else []
    found = _resolve_habits(conn, user_id, body.text, detected, cast, today, settings)

    response_type = analysis.response_type
    if response_type != "mission_update" or not counted:
        response_type = "evidence_added" if found else "reply_only"
    report = _save_report(
        conn,
        user_id,
        body,
        existing_id,
        response_type=response_type,
        ai_reply=analysis.reply.strip() or DEFAULT_REPLY,
        report_date=today,
        idempotency_key=idempotency_key,
        counts_as_day=counted,
    )

    newly_ready = []
    days_by_lead = {}
    for lead, habit, quote in found.values():
        leads.add_evidence(conn, lead["id"], report["id"], quote)
        refreshed, days = refresh_lead(conn, lead["id"], settings.ready_threshold_days)
        if (
            refreshed["status"] == "tracking"
            and not lead["dismissed_at"]
            and explicit_pattern(body.text, habit, quote, len(found) == 1)
        ):
            refreshed = leads.set_status(conn, lead["id"], "ready")
        days_by_lead[lead["id"]] = {
            "distinct_days": refreshed["distinct_days"],
            "days_left": 0
            if refreshed["status"] == "ready"
            else max(0, settings.ready_threshold_days - days),
        }
        if refreshed["status"] == "ready" and lead["status"] != "ready":
            title = "Suspect found!" if habit.kind == "bad" else "Recruit found!"
            newly_ready.append({**refreshed, "announcement": title})

    updates = []
    # A question must not alter streaks, even after a practice gap.
    for character in cast if counted else ():
        seen = character["lead_id"] in found
        # Silence about a suspect is neither a setback nor a successful check-in.
        # A reported mission result is processed separately below.
        if character["kind"] == "suspect" and not seen:
            continue
        update = progress.advance(
            conn,
            user_id,
            character,
            today,
            settings,
            seen=seen,
            practiced=seen,
            report_id=report["id"],
        )
        if update:
            updates.append(update)
    done, mission_updates = _finish_missions(
        conn, user_id, report["id"], analysis.mission_results if counted else [], today, settings
    )
    habits = [
        {
            "lead_id": lead["id"],
            "habit_key": lead["habit_key"],
            "label": lead["label"],
            "kind": lead["kind"],
            "quote": quote,
            "confidence": habit.confidence,
            **days_by_lead[lead["id"]],
        }
        for lead, habit, quote in found.values()
    ]
    return {
        **_result(report, habits, newly_ready, updates + mission_updates, done),
        "counted": counted,
        "follow_up": clean_question(analysis.follow_up),
    }


def _save_report(
    conn: Connection, user_id: UUID, body: ReportCreate, existing_id: UUID | None, **fields
) -> dict:
    if existing_id is None:
        return reports.insert(conn, user_id, text=body.text, mood=body.mood, **fields)
    return reports.count(
        conn,
        existing_id,
        response_type=fields["response_type"],
        ai_reply=fields["ai_reply"],
        safety_flag=fields.get("safety_flag", False),
    )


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
        # A model can repeat the first ID for two different actions. An exact known
        # key wins over that ID. Keep ID matching for paraphrases of a known habit.
        lead = by_key.get((key, habit.kind))
        if lead is None:
            matched = by_id.get((habit.matches_existing_id or "").strip().lower())
            if matched and matched["kind"] == habit.kind:
                lead = matched
        if lead is None:
            lead = leads.insert(
                conn, user_id, habit_key=key, label=habit.label, kind=habit.kind, day=today
            )
            by_key[(key, habit.kind)] = lead
        found.setdefault(lead["id"], (lead, habit, quote))
    return found


def refresh_lead(conn: Connection, lead_id: UUID, threshold: int) -> tuple[dict, int]:
    """Return the lead and how many of its days count towards "ready"."""
    lead = leads.refresh_counts(conn, lead_id)
    days = rules.qualifying_days(
        ((e["report_date"], e["created_at"]) for e in leads.list_evidence(conn, lead_id)),
        lead["dismissed_at"],
    )
    status = rules.next_lead_status(lead["status"], days, threshold)
    if status != lead["status"]:
        lead = leads.set_status(conn, lead_id, status)
    return lead, days


def _finish_missions(
    conn: Connection,
    user_id: UUID,
    report_id: UUID,
    outcomes: list[MissionOutcome],
    today: date,
    settings: Settings,
) -> tuple[list[dict], list[dict]]:
    """Finish the open missions the user reported on. Ids the AI made up are ignored."""
    open_missions = {str(m["id"]): m for m in missions.list_for_user(conn, user_id, "open")}
    done, updates = [], []
    for outcome in outcomes:
        mission = open_missions.pop(outcome.mission_id.strip().lower(), None)
        # Custom missions require explicit feedback, never inferred credit.
        if mission is None or mission["plan"] is not None:
            continue
        finished, changed = mission_service.finish(
            conn, user_id, mission, outcome.result, today, settings, report_id
        )
        done.append(finished)
        updates += changed
    return done, updates


def _result(report: dict, habits: list, newly_ready: list, updates: list, done: list) -> dict:
    return {
        "report_id": report["id"],
        "reply": report["ai_reply"],
        "response_type": report["response_type"],
        "safety_flag": report["safety_flag"],
        "habits_found": habits,
        "newly_ready_leads": newly_ready,
        "character_updates": updates,
        "missions_done": done,
    }


def normalize_key(key: str) -> str:
    return re.sub(r"[\W_]+", "_", key.casefold()).strip("_")
