import httpx
import pytest
from langchain_core.exceptions import OutputParserException
from langchain_core.runnables import RunnableLambda
from openai import ConflictError, RateLimitError

from app.ai.client import MAX_ATTEMPTS, AIBusy, AIUnavailable, HabitAI, chat_options
from app.ai.models import RecruitProfile

GOOD = RecruitProfile(
    name="Captain Stride",
    description="Always up early.",
    portrait_key="strong",
    missions=[{"text": "Walk one block", "minutes": 5}],
)


class ScriptedModel:
    def __init__(self, *answers):
        self.answers = list(answers)
        self.requests = []

    def with_structured_output(self, schema, method):
        def answer(messages):
            self.requests.append([message.content for message in messages])
            result = self.answers.pop(0)
            if isinstance(result, Exception):
                raise result
            return result

        return RunnableLambda(answer)


def test_unusable_answers_are_retried_with_a_different_request_each_time():
    # None is what LangChain returns when the model answers without calling the tool.
    model = ScriptedModel(None, OutputParserException("broken JSON"), GOOD)
    assert HabitAI(model).create_recruit({}) == GOOD
    assert len({tuple(request) for request in model.requests}) == 3


def test_gives_up_after_the_last_attempt():
    model = ScriptedModel(*[None] * MAX_ATTEMPTS)
    with pytest.raises(AIUnavailable):
        HabitAI(model).create_recruit({})
    assert len(model.requests) == MAX_ATTEMPTS


def test_provider_errors_are_not_retried_here():
    model = ScriptedModel(RuntimeError("provider is down"), GOOD)
    with pytest.raises(AIUnavailable):
        HabitAI(model).create_recruit({})
    assert len(model.requests) == 1


def test_a_slow_unusable_answer_is_not_retried():
    model = ScriptedModel(None, GOOD)
    with pytest.raises(AIUnavailable):
        HabitAI(model, retry_within=-1).create_recruit({})
    assert len(model.requests) == 1


def test_only_qwen_models_are_told_not_to_think():
    assert chat_options("qwen/qwen3.7-max:free", False) == {
        "extra_body": {"enable_thinking": False}
    }
    assert chat_options("qwen/qwen3.7-max:free", True) == {}
    assert chat_options("another/model", False) == {}


def test_a_rate_limit_is_told_apart_from_other_failures(monkeypatch):
    monkeypatch.setattr("app.ai.client.sleep", lambda _: None)
    request = httpx.Request("POST", "https://ai.test")
    limit = RateLimitError("slow down", response=httpx.Response(429, request=request), body=None)
    with pytest.raises(AIBusy):
        HabitAI(ScriptedModel(limit, limit)).create_recruit({})
    assert HabitAI(ScriptedModel(limit, GOOD)).create_recruit({}) == GOOD


def test_a_conflict_with_an_identical_request_is_retried(monkeypatch):
    monkeypatch.setattr("app.ai.client.sleep", lambda _: None)
    request = httpx.Request("POST", "https://ai.test")
    conflict = ConflictError("busy", response=httpx.Response(409, request=request), body=None)
    assert HabitAI(ScriptedModel(conflict, GOOD)).create_recruit({}) == GOOD


def test_bean_uses_short_evidence_when_discovery_title_exceeds_limit():
    from app.ai.models import Guidance

    result = Guidance.model_validate(
        {
            "reply": "I noticed a pattern.",
            "goal": "",
            "minutes": 0,
            "discovery": {
                "kind": "suspect",
                "habit": "scrolling TikTok instead of studying for my exam",
                "quote": "scrolling TikTok",
                "name": "Sir Scrolls",
                "frequency": "almost every night",
                "portrait_key": "scroll",
            },
        }
    )
    assert result.discovery.habit == "scrolling TikTok"


def test_optional_errors_preserve_reply_and_safety_but_never_bypass_core_validation():
    from pydantic import ValidationError

    from app.ai.models import Guidance

    data = dict(
        safety_flag=True,
        reply="Stay safe.",
        goal="",
        minutes=0,
        discovery={"kind": "bad"},
        choices=["x" * 60],
        steps=None,
        question=None,
        findings=[{}],
    )
    result = Guidance.model_validate(data)
    assert result == Guidance(reply="Stay safe.", safety_flag=True, goal="", minutes=0)
    for key, value in [("reply", ""), ("safety_flag", "invalid"), ("minutes", -1)]:
        with pytest.raises(ValidationError):
            Guidance.model_validate({**data, key: value})


def test_preview_retries_only_one_fast_format_failure():
    from app.ai.models import Guidance

    expected = Guidance(reply="Let's start.", goal="", minutes=0)
    for errors in (1, 2):
        model = ScriptedModel(*[OutputParserException("invalid")] * errors, expected)
        ai = HabitAI(model, "json_mode", retry_within=0, format_retry_window=10)
        if errors == 1:
            assert ai.ask({"mode": "General"}) == expected
        else:
            with pytest.raises(AIUnavailable):
                ai.ask({"mode": "General"})
        assert len(model.requests) == 2
        assert model.requests[0] != model.requests[1]


@pytest.mark.parametrize("task", [{}, {"goal": None, "minutes": None}])
def test_real_discovery_can_omit_unused_task_fields(task):
    from app.ai.models import Guidance

    result = Guidance.model_validate(
        {
            "reply": "Three hours is a hefty case file.",
            "discovery": {
                "kind": "suspect",
                "habit": "TikTok Before Study",
                "name": "The Midnight Scroller",
                "portrait_key": "scroll",
                "quote": "scrolling TikTok",
                "frequency": "almost every night",
            },
            **task,
        }
    )
    assert result.discovery.name == "The Midnight Scroller"
    assert (result.goal, result.minutes) == ("", 0)
