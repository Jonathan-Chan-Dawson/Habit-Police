"""What the user decides about a lead."""

from typing import get_args
from uuid import UUID

from fastapi import HTTPException
from psycopg import Connection

from app.ai.client import HabitAI
from app.db import lock_user, transaction
from app.repositories import characters, events, leads, missions
from app.schemas import ManualCharacter, RecruitPortrait, SuspectPortrait
from app.services.reports import normalize_key


def create_manual(user_id: UUID, body: ManualCharacter) -> dict:
    suspect = body.kind == "suspect"
    kind = "bad" if suspect else "good"
    key = normalize_key(body.habit)
    options = get_args(SuspectPortrait if suspect else RecruitPortrait)
    if not key or (body.portrait_key and body.portrait_key not in options):
        raise HTTPException(422, "Check the habit and portrait.")
    with transaction() as conn:
        lock_user(conn, user_id)
        # Reuse a matching lead, retaining any genuine evidence. The habit key
        # also makes retries safe, without another character or opening event.
        lead = next(
            (
                candidate
                for candidate in leads.list_for_user(conn, user_id)
                if candidate["kind"] == kind
                and (candidate["habit_key"] == key or normalize_key(candidate["label"]) == key)
            ),
            None,
        )
        if lead is None:
            lead = leads.insert(conn, user_id, habit_key=key, label=body.habit, kind=kind, day=None)
        elif lead["status"] == "promoted":
            return _existing(conn, user_id, lead["id"])
        character = characters.insert(
            conn,
            user_id,
            lead,
            manual=True,
            check_in_label=body.check_in_label,
            name=body.name
            or ("The " + body.habit + " Bandit" if suspect else "Rookie " + body.habit),
            description="Catch me at the first cue."
            if suspect
            else "One small practice at a time.",
            portrait_key=body.portrait_key or options[0],
            triggers=[],
        )
        leads.set_status(conn, lead["id"], "promoted")
        events.insert(conn, user_id, character["id"], "opened")
        return _detail(conn, character)


def confirm_pattern(user_id: UUID, lead_id: UUID) -> dict:
    """Explicit confirmation unlocks the invitation, without filing another incident."""
    with transaction() as conn:
        lock_user(conn, user_id)
        lead = _get_lead(conn, user_id, lead_id)
        if lead["status"] == "ready":
            return lead
        if lead["status"] != "tracking" or not lead["evidence_count"]:
            raise HTTPException(409, "This clue is no longer pending")
        return leads.set_status(conn, lead_id, "ready")


def promote(user_id: UUID, lead_id: UUID, ai: HabitAI) -> dict:
    with transaction() as conn:
        lead = _promotable_lead(conn, user_id, lead_id)
        if lead["status"] == "promoted":
            return _existing(conn, user_id, lead_id)
        evidence = leads.list_evidence(conn, lead_id)

    payload = {
        "habit": {key: lead[key] for key in ("habit_key", "label", "distinct_days")},
        "evidence": [{"date": e["report_date"], "quote": e["quote"]} for e in evidence[-12:]],
    }
    if lead["kind"] == "bad":
        profile = ai.create_suspect(payload)
        triggers = profile.triggers
    else:
        profile = ai.create_recruit(payload)
        triggers = []

    with transaction() as conn:
        lock_user(conn, user_id)
        # The lead may have changed during the AI call, for example through a double tap.
        lead = _promotable_lead(conn, user_id, lead_id)
        if lead["status"] == "promoted":
            return _existing(conn, user_id, lead_id)
        options = get_args(SuspectPortrait if lead["kind"] == "bad" else RecruitPortrait)
        used = [c["portrait_key"] for c in characters.list_for_user(conn, user_id)]
        portrait = min(options, key=lambda p: (used.count(p), p != profile.portrait_key))
        character = characters.insert(
            conn,
            user_id,
            lead,
            name=profile.name,
            description=profile.description,
            triggers=triggers,
            check_in_label=getattr(profile, "check_in_label", None),
            portrait_key=portrait,
        )
        events.insert(conn, user_id, character["id"], "opened")
        for index, mission in enumerate(profile.missions):
            status = "queued" if index else "open"
            missions.insert(conn, user_id, character["id"], mission.text, mission.minutes, status)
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
        **(characters.get(conn, character["user_id"], character["id"]) or character),
        "evidence": leads.list_evidence(conn, character["lead_id"]),
        "missions": missions.list_for_character(conn, character["id"]),
    }
