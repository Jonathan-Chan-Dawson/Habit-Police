"""What the user decides about a lead or a mission."""

from uuid import UUID

from fastapi import HTTPException
from psycopg import Connection

from app.ai.client import HabitAI
from app.db import lock_user, transaction
from app.repositories import characters, events, leads, missions


def promote(user_id: UUID, lead_id: UUID, ai: HabitAI) -> dict:
    with transaction() as conn:
        lead = _promotable_lead(conn, user_id, lead_id)
        if lead["status"] == "promoted":
            return _existing(conn, user_id, lead_id)
        evidence = leads.list_evidence(conn, lead_id)

    payload = {
        "habit": {key: lead[key] for key in ("habit_key", "label", "distinct_days")},
        "evidence": [{"date": e["report_date"], "quote": e["quote"]} for e in evidence],
    }
    if lead["kind"] == "bad":
        profile = ai.create_suspect(payload)
        triggers, first_mission = profile.triggers, profile.first_mission
    else:
        profile = ai.create_recruit(payload)
        triggers, first_mission = [], None

    with transaction() as conn:
        lock_user(conn, user_id)
        # The lead may have changed during the AI call, for example through a double tap.
        lead = _promotable_lead(conn, user_id, lead_id)
        if lead["status"] == "promoted":
            return _existing(conn, user_id, lead_id)
        character = characters.insert(
            conn,
            user_id,
            lead,
            name=profile.name,
            description=profile.description,
            triggers=triggers,
            portrait_key=profile.portrait_key,
        )
        events.insert(conn, user_id, character["id"], "opened")
        if first_mission:
            missions.insert(conn, user_id, character["id"], first_mission)
        leads.set_status(conn, lead_id, "promoted")
        return _detail(conn, character)


def dismiss(user_id: UUID, lead_id: UUID) -> dict:
    with transaction() as conn:
        lock_user(conn, user_id)
        lead = _get_lead(conn, user_id, lead_id)
        if lead["status"] == "promoted":
            raise HTTPException(409, "This lead already has a character")
        if lead["status"] == "dismissed":
            return lead
        return leads.set_status(conn, lead_id, "dismissed")


def character_detail(user_id: UUID, character_id: UUID) -> dict:
    with transaction() as conn:
        character = characters.get(conn, user_id, character_id)
        if character is None:
            raise HTTPException(404, "Character not found")
        return _detail(conn, character)


def record_mission_result(user_id: UUID, mission_id: UUID, result: str) -> dict:
    with transaction() as conn:
        mission = missions.get_for_update(conn, user_id, mission_id)
        if mission is None:
            raise HTTPException(404, "Mission not found")
        if mission["status"] == "done":
            if mission["result"] == result:
                return mission
            raise HTTPException(409, "This mission already has a result")
        events.insert(
            conn,
            user_id,
            mission["character_id"],
            "mission_done",
            mission_id=mission_id,
            result=result,
        )
        return missions.finish(conn, mission_id, result)


def _get_lead(conn: Connection, user_id: UUID, lead_id: UUID) -> dict:
    lead = leads.get(conn, user_id, lead_id)
    if lead is None:
        raise HTTPException(404, "Lead not found")
    return lead


def _promotable_lead(conn: Connection, user_id: UUID, lead_id: UUID) -> dict:
    lead = _get_lead(conn, user_id, lead_id)
    if lead["status"] not in ("ready", "promoted"):
        raise HTTPException(409, "This lead is not ready yet")
    return lead


def _existing(conn: Connection, user_id: UUID, lead_id: UUID) -> dict:
    return _detail(conn, characters.get_by_lead(conn, user_id, lead_id))


def _detail(conn: Connection, character: dict) -> dict:
    return {
        **character,
        "evidence": leads.list_evidence(conn, character["lead_id"]),
        "missions": missions.list_for_character(conn, character["id"]),
    }
