import pytest
from langchain_core.exceptions import OutputParserException
from langchain_core.runnables import RunnableLambda

from app.ai.client import MAX_ATTEMPTS, AIUnavailable, HabitAI
from app.ai.models import RecruitProfile

GOOD = RecruitProfile(name="Captain Stride", description="Always up early.", portrait_key="strong")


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
