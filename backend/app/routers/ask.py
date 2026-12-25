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
        # UI shortcuts are requests, never observations about the user's behavior.
        skip = body.text.startswith("Skip this question")
        notes = [
            note
            for note in [body.text, *(turn.note for turn in body.history)]
            if not note.startswith(
                ("Skip this question", "Ask me one helpful", "Turn this into one practical mission")
            )
        ]
        verified = {
            item.label: item
            for item in answer.findings
            if body.mode == "Investigate" and any(item.quote in note for note in notes)
        }
        # Never turn an attachment or an assistant's suggestion into a discovery.
        offer = answer.discovery
        if offer and (
            skip
            or body.mode not in ("Investigate", "General")
            or not any(offer.quote in note for note in notes)
            or not any(offer.frequency in note for note in notes)
            or offer.portrait_key
            not in get_args(RecruitPortrait if offer.kind == "recruit" else SuspectPortrait)
        ):
            offer = None
        if body.mode == "Listen":
            return Guidance(reply=answer.reply, goal="", minutes=0)
        allow_question = (
            body.mode in ("Investigate", "General")
            and not skip
            and not offer
            and not answer.goal
            and "no questions" not in body.style
            and bool(answer.question)
        )
        # Earlier mobile builds reject the entire response if given a fourth option.
        return answer.model_copy(
            update={
                "findings": list(verified.values()),
                "discovery": offer,
                "question": answer.question if allow_question else "",
                "choices": answer.choices[: body.choice_limit] if allow_question else [],
            }
        )
    return ask.answer(user_id, body, ai, now)
