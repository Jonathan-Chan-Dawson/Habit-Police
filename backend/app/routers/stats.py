from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth import UserId
from app.clock import get_now
from app.db import transaction
from app.repositories import stats
from app.schemas import StatsSummary

router = APIRouter()


@router.get("/stats", response_model=StatsSummary, tags=["stats"])
def get_stats(user_id: UserId, now: Annotated[datetime, Depends(get_now)]):
    with transaction() as conn:
        return stats.summary_for_user(conn, user_id, now)
