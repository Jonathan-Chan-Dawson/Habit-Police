from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, Response

from app.ai.client import HabitAI, get_ai
from app.ai.models import Guidance
from app.auth import UserId
from app.clock import get_now
from app.config import Settings, get_settings
from app.db import transaction
from app.repositories import reports
from app.schemas import BeanQuestion, Report, ReportCreate, ReportResult
from app.services.reports import submit_report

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


@router.get("", response_model=list[Report])
def list_reports(
    user_id: UserId,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    with transaction() as conn:
        return reports.list_for_user(conn, user_id, limit, offset)


@router.post("/ask")
def ask_bean(
    body: BeanQuestion, user_id: UserId, ai: Annotated[HabitAI, Depends(get_ai)]
) -> Guidance:
    """Read-only guidance. No report history, evidence, or mission writes."""
    answer = ai.ask(body.model_dump(exclude_unset=True))
    # Findings are excerpts, never a second way of submitting evidence.
    notes = [body.text, *(turn.note for turn in body.history)]
    verified = {
        item.label: item
        for item in answer.findings
        if body.mode == "Investigate" and any(item.quote in note for note in notes)
    }
    return answer.model_copy(update={"findings": list(verified.values())})
