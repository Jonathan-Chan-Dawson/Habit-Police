"""The AI calls. They all return validated models or raise AIUnavailable."""

import json
import logging
import re
from functools import lru_cache
from time import monotonic, sleep
from typing import Any
from uuid import uuid4

from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from openai import (
    APIConnectionError,
    APITimeoutError,
    ConflictError,
    InternalServerError,
    RateLimitError,
)
from pydantic import BaseModel, ValidationError

from app.ai import prompts
from app.ai.models import Guidance, OfficerAnswer, RecruitProfile, ReportAnalysis, SuspectProfile
from app.config import get_settings

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3
# Worth one more try. A conflict means the provider is still working on an identical request.
TEMPORARY = (APIConnectionError, ConflictError, InternalServerError, RateLimitError)
RETRY_NOTE = "Your last answer was invalid. Answer again and include every required field."


class AIUnavailable(Exception):
    pass


class AIBusy(AIUnavailable):
    """The provider's rate limit was reached. Waiting helps, unlike with most other failures."""


def chat_options(model: str, thinking: bool) -> dict[str, Any]:
    """Extra ChatOpenAI arguments. enable_thinking is Qwen's own setting, so only Qwen gets it."""
    return (
        {}
        if thinking or "qwen" not in model.lower()
        else {"extra_body": {"enable_thinking": False}}
    )


@lru_cache(maxsize=16)
def _schema_text(schema: type[BaseModel], mode: str) -> str:
    """Cache only static schema text, never a user's request or response."""
    spec = schema.model_json_schema()
    if schema is Guidance:
        fields = spec["properties"]
        if mode != "Investigate":
            fields.pop("findings")
            spec["$defs"].pop("Finding")
        if mode not in ("Investigate", "General"):
            fields.pop("discovery")
            spec["$defs"].pop("Discovery")
            fields.pop("question")
            fields.pop("choices")
        if mode == "Listen":
            fields.pop("steps")
    return json.dumps(spec, separators=(",", ":"))


class HabitAI:
    def __init__(
        self,
        model: BaseChatModel,
        method: str = "function_calling",
        retry_within: float = 30,
        *,
        format_retry_window: float = 0,
    ):
        self._model = model
        self._method = method
        self._retry_within = retry_within
        self._format_retry_window = format_retry_window

    def ask(self, payload: dict[str, Any]) -> Guidance:
        system = prompts.bean_prompt(payload["mode"], payload.get("style", ""))
        return self._call(Guidance, system, payload)

    def analyze_report(self, payload: dict[str, Any]) -> ReportAnalysis:
        return self._call(ReportAnalysis, prompts.ANALYZE_REPORT, payload)

    def answer_request(self, payload: dict[str, Any]) -> OfficerAnswer:
        return self._call(OfficerAnswer, prompts.ANSWER_REQUEST, payload)

    def create_suspect(self, payload: dict[str, Any]) -> SuspectProfile:
        return self._call(SuspectProfile, prompts.CREATE_SUSPECT, payload)

    def create_recruit(self, payload: dict[str, Any]) -> RecruitProfile:
        return self._call(RecruitProfile, prompts.CREATE_RECRUIT, payload)

    def chat(self, messages: list[BaseMessage]) -> str:
        """A plain-text answer to a whole conversation."""
        started = monotonic()
        for attempt in (1, 2):
            try:
                text = self._model.invoke(messages).text
            except Exception as exc:
                # Log only the type: provider errors can echo the user's private messages.
                logger.warning("AI chat failed: %s", type(exc).__name__)
                # A timeout already used up the wait. Anything else temporary gets one more try.
                retry = isinstance(exc, TEMPORARY) and not isinstance(exc, APITimeoutError)
                if attempt == 2 or not retry or monotonic() - started >= self._retry_within:
                    raise _failed(exc) from exc
                sleep(1)
                continue
            # The app shows plain text, and models slip into Markdown anyway.
            text = re.sub(r"\*\*(.+?)\*\*", r"\1", text).strip()
            if not text:
                logger.warning("AI chat returned no text")
                raise AIUnavailable("the model gave no usable answer")
            logger.info("AI chat took %.1fs", monotonic() - started)
            return text[:2000]
        raise AssertionError("unreachable")

    def _call[T: BaseModel](self, schema: type[T], system: str, payload: dict[str, Any]) -> T:
        if self._method == "json_mode":
            mode = payload.get("mode", "") if schema is Guidance else ""
            system += "\nReturn JSON matching this schema:\n" + _schema_text(schema, mode)
        messages = [
            SystemMessage(system),
            HumanMessage(
                json.dumps(payload, default=str, ensure_ascii=False, separators=(",", ":"))
            ),
        ]
        model = self._model.with_structured_output(schema, method=self._method)
        started = monotonic()
        failure: Exception | None = None
        for attempt in range(MAX_ATTEMPTS):
            # Calls can take 40 seconds. Retrying a slow one would outlast the app's own timeout.
            # A short preview request may retry a malformed answer once. Transport
            # failures still follow retry_within, so we never retry rate limits there.
            window = self._retry_within or (self._format_retry_window if attempt == 1 else 0)
            if attempt and (not window or monotonic() - started > window):
                break
            # Some providers cache answers, so a retry must differ from the request that failed.
            retry = [HumanMessage(f"{RETRY_NOTE} (retry {uuid4().hex})")] if attempt else []
            sent = monotonic()
            try:
                result = model.invoke(messages + retry)
            except (OutputParserException, ValidationError) as exc:
                logger.warning("AI call %s was invalid: %s", schema.__name__, type(exc).__name__)
                continue
            except TEMPORARY as exc:
                logger.warning("AI call %s failed: %s", schema.__name__, type(exc).__name__)
                # A timeout already used up the wait, and one more try is enough for the rest.
                if not self._retry_within or isinstance(exc, APITimeoutError) or failure:
                    raise _failed(exc) from exc
                failure = exc
                sleep(1)
                continue
            except Exception as exc:
                # Log only the type: provider errors can echo the user's private report.
                logger.error("AI call %s failed: %s", schema.__name__, type(exc).__name__)
                raise AIUnavailable from exc
            if isinstance(result, schema):
                logger.info("AI call %s took %.1fs", schema.__name__, monotonic() - sent)
                return result
            # Happens when the model answers in plain text or leaves out a required field.
            logger.warning("AI call %s returned no structured output", schema.__name__)
        logger.error("AI call %s gave up without a usable answer", schema.__name__)
        raise _failed(failure) from failure


def _failed(cause: Exception | None) -> AIUnavailable:
    if isinstance(cause, RateLimitError):
        return AIBusy("the provider's rate limit was reached")
    return AIUnavailable("the model gave no usable answer")


@lru_cache
def get_ai() -> HabitAI:
    settings = get_settings()
    # The base URL is required because the library would otherwise send the key to OpenAI.
    required = (settings.llm_model, settings.llm_api_key.get_secret_value(), settings.llm_base_url)
    if not all(required):
        logger.error("LLM_MODEL, LLM_API_KEY and LLM_BASE_URL must be set in .env")
        raise AIUnavailable
    model = ChatOpenAI(
        model=settings.llm_model,
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        timeout=settings.llm_timeout_seconds,
        # The library also retries timeouts, which would double the longest wait.
        max_retries=0,
        **chat_options(settings.llm_model, settings.llm_thinking),
    )
    return HabitAI(model, settings.llm_structured_method, settings.llm_timeout_seconds / 2)
