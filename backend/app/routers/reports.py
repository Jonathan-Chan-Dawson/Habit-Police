from datetime import datetime
from typing import Annotated
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response

from app.ai.client import HabitAI, get_ai
from app.auth import UserId
from app.clock import get_now
from app.config import Settings, get_settings
from app.db import transaction
from app.repositories import reports
from app.schemas import Report, ReportCreate, ReportResult
from app.services.reports import count_report, log_observation, submit_report

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", status_code=201, response_model=ReportResult)
def create_report(
    body: ReportCreate,
    user_id: UserId,
    ai: Annotated[HabitAI, Depends(get_ai)],
    settings: Annotated[Settings, Depends(get_settings)],
    now: Annotated[datetime, Depends(get_now)],
    response: Response,
    idempotency_key: Annotated[
        str | None,
        Header(
            alias="Idempotency-Key",
            min_length=1,
            max_length=100,
            description="Optional. A retry with the same key returns the first result "
            "instead of saving the report again.",
        ),
    ] = None,
):
    result, replayed = submit_report(user_id, body, ai, settings, now, idempotency_key)
    if replayed:
        response.headers["Idempotent-Replayed"] = "true"
    return result


@router.post("/practice/{character_id}", response_model=ReportResult)
def record_practice(
    character_id: UUID,
    user_id: UserId,
    settings: Annotated[Settings, Depends(get_settings)],
    now: Annotated[datetime, Depends(get_now)],
    timezone: str = "UTC",
    key: Annotated[str | None, Header(alias="Idempotency-Key", min_length=1, max_length=50)] = None,
):
    try:
        day = now.astimezone(ZoneInfo(timezone)).date()
    except (KeyError, ValueError, OSError) as exc:
        raise HTTPException(422, "Invalid timezone") from exc
    return log_observation(user_id, character_id, day, settings, incident=False, key=key)


@router.post("/incident/{character_id}", response_model=ReportResult)
def record_incident(
    character_id: UUID,
    user_id: UserId,
    settings: Annotated[Settings, Depends(get_settings)],
    now: Annotated[datetime, Depends(get_now)],
    timezone: str = "UTC",
    key: Annotated[str | None, Header(alias="Idempotency-Key", min_length=1, max_length=50)] = None,
):
    try:
        day = now.astimezone(ZoneInfo(timezone)).date()
    except (KeyError, ValueError, OSError) as exc:
        raise HTTPException(422, "Invalid timezone") from exc
    return log_observation(user_id, character_id, day, settings, incident=True, key=key)


@router.post("/{report_id}/count", response_model=ReportResult)
def count_as_report(
    report_id: UUID,
    user_id: UserId,
    ai: Annotated[HabitAI, Depends(get_ai)],
    settings: Annotated[Settings, Depends(get_settings)],
):
    """For a message that was wrongly read as a question (`counted: false`). Safe to repeat."""
    return count_report(user_id, report_id, ai, settings)


@router.get("", response_model=list[Report])
def list_reports(
    user_id: UserId,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    with transaction() as conn:
        return reports.list_for_user(conn, user_id, limit, offset)
