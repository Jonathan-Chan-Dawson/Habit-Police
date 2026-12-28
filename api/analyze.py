"""Stateless gameplay with personal keys or a limited, invitation-only judge session."""

import json
import logging
import re
import sys
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field, ValidationError
from starlette.concurrency import run_in_threadpool

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.ai import judge
from app.ai.chat import converse
from app.ai.client import AIUnavailable, HabitAI, chat_options
from app.ai.evidence import explicit_pattern, find_quote, guidance
from app.ai.models import clean_question
from app.schemas import BeanQuestion, ChatRequest, FollowUpTo, Intent

logger = logging.getLogger(__name__)

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False)


class Note(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    mood: int | None = Field(default=None, strict=True, ge=0, le=5)
    # Without an intent this is a report. Nothing is saved either way.
    intent: Intent | None = None
    follow_up_to: FollowUpTo | None = None


def reply(status: int, **body):
    return JSONResponse(body, status_code=status, headers={"Cache-Control": "no-store"})


def execute(key: str, note: Note | BeanQuestion | ChatRequest):
    model = ChatOpenAI(
        model=judge.MODEL,
        api_key=key,
        base_url=judge.PROVIDER,
        timeout=35,
        max_retries=0,
        max_tokens=850,
        **chat_options(judge.MODEL, thinking=False),
    )
    ai = HabitAI(
        model,
        "json_mode",
        retry_within=0,
        format_retry_window=10 if isinstance(note, BeanQuestion) else 0,
    )
    if isinstance(note, ChatRequest):
        return reply(200, **converse(ai, note).model_dump())
    if isinstance(note, BeanQuestion):
        return reply(200, **guidance(ai, note).model_dump())
    background = {"known_characters": [], "open_missions": [], "recent_reports": []}
    offers = []
    if note.intent:
        result = ai.answer_request(
            {
                "request": note.model_dump(include={"intent", "mood", "text"}),
                "follow_up_to": note.follow_up_to and note.follow_up_to.model_dump(),
                **background,
            }
        )
    else:
        result = ai.analyze_report(
            {
                "today_report": note.model_dump(include={"text", "mood"}),
                "known_leads": [],
                **background,
            }
        )
        # Match the same one-day evidence rule. No account write or extra generation.
        if result.is_report and not result.safety_flag:
            for h in result.habits:
                quote = find_quote(note.text, h.quote)
                # Models sometimes include "instead of ..." in an otherwise exact action.
                # Keep the frequency attached to its action, never borrow it across clauses.
                if quote:
                    quote = re.split(r"\binstead of\b", quote, flags=re.IGNORECASE)[
                        0
                    ].strip()
                if (
                    quote
                    and h.confidence >= 0.8
                    and (
                        explicit_pattern(note.text, h, quote, len(result.habits) == 1)
                        or (
                            explicit_pattern(quote, h, quote, True)
                            and explicit_pattern(note.text, h, quote, True)
                        )
                    )
                ):
                    offers.append(
                        {"kind": h.kind, "habit": h.label[:40], "quote": quote[:160]}
                    )
    quiet = result.safety_flag or note.follow_up_to or offers
    message = result.reply
    if not result.safety_flag and re.search(
        r"\b(?:case opened|opened (?:a |the )?case|on file|filed|saved|"
        r"booked|arrested|recruited)\b",
        message,
        re.IGNORECASE,
    ):
        message = (
            "I spotted a possible pattern. Does it fit?"
            if offers
            else "Thanks for checking in. This note stays in your session."
        )
    return reply(
        200,
        reply=message,
        flagged=result.safety_flag,
        offers=offers[:4],
        follow_up=None if quiet else clean_question(result.follow_up),
    )


@app.post("/api/analyze")
async def analyze(request: Request):
    auth = request.headers.get("authorization", "")
    action = request.headers.get("x-judge")
    sid = None
    if action:
        if auth or action not in ("open", "ask"):
            return reply(403)
        sid = judge.session(request, opening=action == "open")
        if action == "open":
            response = reply(200, ready=True)
            response.set_cookie(
                judge.COOKIE,
                sid + "." + judge.signature("session:" + sid),
                secure=True,
                httponly=True,
                samesite="strict",
                path="/",
            )
            return response
    else:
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
        data = json.loads(raw)
        kind = ChatRequest if "messages" in data else BeanQuestion if "mode" in data else Note
        note = kind.model_validate(data)
    except (ValueError, TypeError, ValidationError):
        return reply(422)
    text = note.messages[-1].text if isinstance(note, ChatRequest) else note.text
    if sid and (len(text) > 1500 or len(raw) > 20000):
        return reply(413)
    try:
        if not sid:
            return await run_in_threadpool(execute, key, note)
        async with httpx.AsyncClient(timeout=4) as client:
            left = await judge.reserve(client, request, sid)
            try:
                key = await judge.free_key(client)
                result = await run_in_threadpool(execute, key, note)
                result.headers["X-Judge-Remaining"] = str(left)
                return result
            finally:
                try:
                    await judge.reserve(client, request, sid, finish=True)
                except (
                    HTTPException,
                    httpx.HTTPError,
                    KeyError,
                    TypeError,
                    ValueError,
                    IndexError,
                ):
                    logger.warning("Judge lease will expire automatically")
    except AIUnavailable as exc:
        status = getattr(exc.__cause__, "status_code", None)
        return reply(status if not sid and status in (401, 403, 429) else 503)
    except (httpx.HTTPError, KeyError, TypeError, ValueError, IndexError) as exc:
        logger.warning("Preview unavailable (%s)", type(exc).__name__)
        return reply(503)
