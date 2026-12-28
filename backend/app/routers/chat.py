from typing import Annotated

from fastapi import APIRouter, Depends

from app.ai.chat import converse
from app.ai.client import HabitAI, get_ai
from app.auth import UserId
from app.schemas import ChatReply, ChatRequest

router = APIRouter(tags=["chat"])


@router.post("/chat")
def chat(body: ChatRequest, _user_id: UserId, ai: Annotated[HabitAI, Depends(get_ai)]) -> ChatReply:
    """Talk to Bean about the game or anything else. Saves nothing, so it is safe to repeat."""
    return converse(ai, body)
