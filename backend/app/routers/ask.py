from datetime import datetime
from typing import Annotated, get_args

from fastapi import APIRouter, Depends

from app.ai.client import HabitAI, get_ai
from app.ai.models import Guidance
from app.auth import UserId
from app.clock import get_now
from app.schemas import AskCreate, AskResult, BeanQuestion, RecruitPortrait, SuspectPortrait
from app.services import ask

router = APIRouter(tags=["ask"])


@router.post("/reports/ask", include_in_schema=False)
@router.post("/ask", response_model=AskResult | Guidance)
def ask_officer(
    body: AskCreate | BeanQuestion,
    user_id: UserId,
    ai: Annotated[HabitAI, Depends(get_ai)],
    now: Annotated[datetime, Depends(get_now)],
):
    """Advice, an investigation or a mission idea. Saves nothing, so it is safe to repeat."""
    # V3 sends only the context reviewed on device. Legacy reference IDs
    # are resolved by the owner-scoped service below.
    if isinstance(body, BeanQuestion):
        answer = ai.ask(body.model_dump(exclude_unset=True))
        notes = [body.text, *(turn.note for turn in body.history)]
        verified = {
            item.label: item
            for item in answer.findings
            if body.mode == "Investigate" and any(item.quote in note for note in notes)
        }
        # Never turn an attachment or an assistant's suggestion into a discovery.
        offer = answer.discovery
        if offer and (
            body.mode not in ("Investigate", "General")
            or not any(offer.quote in note for note in notes)
            or not any(offer.frequency in note for note in notes)
            or offer.portrait_key
            not in get_args(RecruitPortrait if offer.kind == "recruit" else SuspectPortrait)
        ):
            offer = None
        # Earlier mobile builds reject the entire response if given a fourth option.
        return answer.model_copy(
            update={
                "findings": list(verified.values()),
                "discovery": offer,
                "choices": answer.choices[: body.choice_limit],
            }
        )
    return ask.answer(user_id, body, ai, now)
