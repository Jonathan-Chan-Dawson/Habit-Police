"""The two AI calls. Both return validated models or raise AIUnavailable."""

import json
import logging
from functools import lru_cache
from typing import Any
from uuid import uuid4

from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, ValidationError

from app.ai import prompts
from app.ai.models import RecruitProfile, ReportAnalysis, SuspectProfile
from app.config import get_settings

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3
RETRY_NOTE = "Your last answer was invalid. Answer again and include every required field."


class AIUnavailable(Exception):
    pass


class HabitAI:
    def __init__(self, model: BaseChatModel, method: str = "function_calling"):
        self._model = model
        self._method = method

    def analyze_report(self, payload: dict[str, Any]) -> ReportAnalysis:
        return self._call(ReportAnalysis, prompts.ANALYZE_REPORT, payload)

    def create_suspect(self, payload: dict[str, Any]) -> SuspectProfile:
        return self._call(SuspectProfile, prompts.CREATE_SUSPECT, payload)

    def create_recruit(self, payload: dict[str, Any]) -> RecruitProfile:
        return self._call(RecruitProfile, prompts.CREATE_RECRUIT, payload)

    def _call[T: BaseModel](self, schema: type[T], system: str, payload: dict[str, Any]) -> T:
        if self._method == "json_mode":
            # json_mode does not send the schema, so it has to be in the prompt.
            system += "\nAnswer with one JSON object matching this JSON schema:\n" + json.dumps(
                schema.model_json_schema()
            )
        messages = [
            SystemMessage(system),
            HumanMessage(json.dumps(payload, default=str, ensure_ascii=False)),
        ]
        model = self._model.with_structured_output(schema, method=self._method)
        for attempt in range(MAX_ATTEMPTS):
            # Some providers cache answers, so a retry must differ from the request that failed.
            retry = [HumanMessage(f"{RETRY_NOTE} (retry {uuid4().hex})")] if attempt else []
            try:
                result = model.invoke(messages + retry)
            except (OutputParserException, ValidationError) as exc:
                logger.warning("AI call %s was invalid: %s", schema.__name__, type(exc).__name__)
                continue
            except Exception as exc:
                # Log only the type: provider errors can echo the user's private report.
                logger.error("AI call %s failed: %s", schema.__name__, type(exc).__name__)
                raise AIUnavailable from exc
            if isinstance(result, schema):
                return result
            # Happens when the model answers in plain text or leaves out a required field.
            logger.warning("AI call %s returned no structured output", schema.__name__)
        logger.error("AI call %s gave up after %s attempts", schema.__name__, MAX_ATTEMPTS)
        raise AIUnavailable("the model did not return the requested structure")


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
        max_retries=1,
    )
    return HabitAI(model, settings.llm_structured_method)
