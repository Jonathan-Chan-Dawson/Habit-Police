"""Stateless Vercel adapter for visitors using their own xKiro account."""

import sys
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field, ValidationError, model_validator
from starlette.concurrency import run_in_threadpool

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.ai.client import AIUnavailable, HabitAI, chat_options
from app.ai.models import clean_question
from app.schemas import FollowUpTo, Intent

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False)


class Note(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    mood: int | None = Field(default=None, strict=True, ge=0, le=5)
    # Without an intent this is a report. Nothing is saved either way.
    intent: Intent | None = None
    follow_up_to: FollowUpTo | None = None

    @model_validator(mode="after")
    def report_needs_a_mood(self):
        if self.intent is None and self.mood is None:
            raise ValueError("a report needs a mood")
        return self


def reply(status: int, **body):
    return JSONResponse(body, status_code=status, headers={"Cache-Control": "no-store"})


@app.post("/api/analyze")
async def analyze(request: Request):
    auth = request.headers.get("authorization", "")
    key = auth.removeprefix("Bearer ")
    if (
        key == auth
        or not 8 <= len(key) <= 512
        or not key.isascii()
        or not key.isprintable()
        or " " in key
    ):
        return reply(401)
    raw = await request.body()
    if len(raw) > 32768:
        return reply(413)
    try:
        note = Note.model_validate_json(raw)
    except ValidationError:
        return reply(422)

    # No cached client, database, session cookie or team key in this deployment.
    name = "qwen/qwen3.7-max:free"
    try:
        model = ChatOpenAI(
            model=name,
            api_key=key,
            base_url="https://api.xkiro.com/v1",
            # Free-model calls often take 10 to 40 seconds. Vercel stops the function at 60.
            timeout=48,
            max_retries=0,
            **chat_options(name, thinking=False),
        )
        ai = HabitAI(model, "json_mode", retry_within=6)
        background = {"known_characters": [], "open_missions": [], "recent_reports": []}
        if note.intent:
            payload = {
                "request": note.model_dump(include={"intent", "mood", "text"}),
                "follow_up_to": note.follow_up_to and note.follow_up_to.model_dump(),
                **background,
            }
            result = await run_in_threadpool(ai.answer_request, payload)
        else:
            payload = {
                "today_report": note.model_dump(include={"text", "mood"}),
                "known_leads": [],
                **background,
            }
            result = await run_in_threadpool(ai.analyze_report, payload)
    except AIUnavailable as exc:
        status = getattr(exc.__cause__, "status_code", None)
        return reply(status if status in (401, 403, 429) else 503)
    except (ValueError, TypeError):
        return reply(503)
    quiet = result.safety_flag or note.follow_up_to
    return reply(
        200,
        reply=result.reply,
        flagged=result.safety_flag,
        follow_up=None if quiet else clean_question(result.follow_up),
    )
