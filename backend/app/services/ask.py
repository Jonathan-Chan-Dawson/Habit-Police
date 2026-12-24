"""Advice, investigations and mission requests. Answers a question and saves nothing."""

from datetime import datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from psycopg import Connection

from app.ai.client import HabitAI
from app.ai.models import clean_question
from app.db import transaction
from app.repositories import characters, leads, missions, reports
from app.schemas import AskCreate, Reference
from app.services.reports import SAFETY_REPLY

MAX_EVIDENCE = 10


def answer(user_id: UUID, body: AskCreate, ai: HabitAI, now: datetime) -> dict:
    today = now.astimezone(ZoneInfo(body.timezone)).date()
    # As with reports, no connection is held during the slow AI call.
    with transaction() as conn:
        cast = characters.list_for_user(conn, user_id)
        about, details = (
            _reference(conn, user_id, body.reference) if body.reference else (None, None)
        )
        payload = {
            "request": {
                "intent": body.intent,
                "date": today,
                "mood": body.mood,
                "text": body.text,
            },
            "follow_up_to": body.follow_up_to and body.follow_up_to.model_dump(),
            "reference": details,
            "known_characters": [_summary(character) for character in cast],
            "open_missions": [
                {"character_id": m["character_id"], "text": m["text"]}
                for m in missions.list_for_user(conn, user_id, "open")
            ],
            "recent_reports": reports.recent_for_ai(conn, user_id),
        }
    result = ai.answer_request(payload)

    if result.safety_flag:
        return {
            "reply": result.reply.strip() or SAFETY_REPLY,
            "safety_flag": True,
            "follow_up": None,
            "mission": None,
        }
    # The attached case decides who the mission is for. Otherwise the AI picks one of the user's.
    target = str(about) if about else (result.character_id or "").strip().lower()
    owner = next((c for c in cast if str(c["id"]) == target), None)
    offer = None
    if body.intent == "mission" and result.mission and owner:
        offer = {
            "character_id": owner["id"],
            "character_name": owner["name"],
            "text": result.mission.text,
            "minutes": result.mission.minutes,
        }
    return {
        "reply": result.reply,
        "safety_flag": False,
        # One question at most: an answer to a question never leads to another one.
        "follow_up": None if body.follow_up_to else clean_question(result.follow_up),
        "mission": offer,
    }


def _summary(character: dict) -> dict:
    fields = ("id", "name", "kind", "status", "rank", "streak", "clean_days")
    return {"habit": character["title"], **{field: character[field] for field in fields}}


def _reference(conn: Connection, user_id: UUID, ref: Reference) -> tuple[UUID | None, dict]:
    """The character the attached item belongs to, if any, and what the AI should know about it."""
    if ref.kind == "report":
        report = reports.get(conn, user_id, ref.id)
        if report is None:
            raise HTTPException(404, "Reference not found")
        fields = ("report_date", "mood", "text")
        return None, {"kind": "earlier_report", **{field: report[field] for field in fields}}

    mission = None
    character_id = ref.id
    if ref.kind == "mission":
        mission = missions.get(conn, user_id, ref.id)
        if mission is None:
            raise HTTPException(404, "Reference not found")
        character_id = mission["character_id"]
    character = characters.get(conn, user_id, character_id)
    if character is None:
        raise HTTPException(404, "Reference not found")
    evidence = leads.list_evidence(conn, character["lead_id"])[-MAX_EVIDENCE:]
    return character["id"], {
        **_summary(character),
        "description": character["description"],
        "triggers": character["triggers"],
        "evidence": [{"date": e["report_date"], "quote": e["quote"]} for e in evidence],
        "missions": [
            {"text": m["text"], "result": m["result"]}
            for m in missions.list_for_character(conn, character["id"])
        ],
        "attached_mission": mission and {"text": mission["text"], "minutes": mission["minutes"]},
    }
