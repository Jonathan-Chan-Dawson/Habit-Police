from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.ai.client import HabitAI, get_ai
from app.auth import UserId
from app.clock import get_now
from app.config import Settings, get_settings
from app.db import transaction
from app.repositories import characters, events, leads, missions
from app.schemas import (
    CaseEvent,
    Character,
    CharacterDetail,
    Lead,
    LeadStatus,
    Mission,
    MissionCreate,
    MissionDone,
    MissionResultBody,
    MissionStatus,
)
from app.services import cases
from app.services import missions as mission_service

router = APIRouter()


@router.get("/leads", response_model=list[Lead], tags=["leads"])
def list_leads(user_id: UserId, status: LeadStatus | None = None):
    with transaction() as conn:
        return leads.list_for_user(conn, user_id, status)


@router.post("/leads/{lead_id}/promote", response_model=CharacterDetail, tags=["leads"])
def promote_lead(lead_id: UUID, user_id: UserId, ai: Annotated[HabitAI, Depends(get_ai)]):
    return cases.promote(user_id, lead_id, ai)


@router.post("/leads/{lead_id}/dismiss", response_model=Lead, tags=["leads"])
def dismiss_lead(lead_id: UUID, user_id: UserId):
    return cases.dismiss(user_id, lead_id)


@router.get("/jail", response_model=list[Character], tags=["characters"])
def jail(user_id: UserId):
    with transaction() as conn:
        return characters.list_for_user(conn, user_id, "suspect")


@router.get("/academy", response_model=list[Character], tags=["characters"])
def academy(user_id: UserId):
    with transaction() as conn:
        return characters.list_for_user(conn, user_id, "recruit")


@router.get("/characters/{character_id}", response_model=CharacterDetail, tags=["characters"])
def get_character(character_id: UUID, user_id: UserId):
    return cases.character_detail(user_id, character_id)


@router.post(
    "/characters/{character_id}/missions",
    status_code=201,
    response_model=Mission,
    tags=["missions"],
)
def accept_mission(character_id: UUID, body: MissionCreate, user_id: UserId):
    """Save a mission suggested by POST /ask. It becomes the character's open mission."""
    return mission_service.accept(user_id, character_id, body)


@router.get("/missions", response_model=list[Mission], tags=["missions"])
def list_missions(user_id: UserId, status: MissionStatus | None = None):
    """All missions across characters, newest first. `status=open` gives the open count."""
    with transaction() as conn:
        return missions.list_for_user(conn, user_id, status)


@router.get("/events", response_model=list[CaseEvent], tags=["characters"])
def list_events(
    user_id: UserId,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """The case timeline, newest first."""
    with transaction() as conn:
        return events.list_for_user(conn, user_id, limit, offset)


@router.post("/missions/{mission_id}/start", response_model=Mission, tags=["missions"])
def start_mission(mission_id: UUID, user_id: UserId):
    """Start the timer. Starting twice keeps the first start."""
    return mission_service.start(user_id, mission_id)


@router.post("/missions/{mission_id}/result", response_model=MissionDone, tags=["missions"])
def mission_result(
    mission_id: UUID,
    body: MissionResultBody,
    user_id: UserId,
    settings: Annotated[Settings, Depends(get_settings)],
    now: Annotated[datetime, Depends(get_now)],
):
    return mission_service.record_result(user_id, mission_id, body, settings, now)
