from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends

from app.ai.client import HabitAI, get_ai
from app.auth import UserId
from app.clock import get_now
from app.schemas import AskCreate, AskResult
from app.services import ask

router = APIRouter(tags=["ask"])


@router.post("/ask", response_model=AskResult)
def ask_officer(
    body: AskCreate,
    user_id: UserId,
    ai: Annotated[HabitAI, Depends(get_ai)],
    now: Annotated[datetime, Depends(get_now)],
):
    """Advice, an investigation or a mission idea. Saves nothing, so it is safe to repeat."""
    return ask.answer(user_id, body, ai, now)
