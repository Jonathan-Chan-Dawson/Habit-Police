import httpx
import pytest
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from openai import APITimeoutError, RateLimitError

from app.ai import client as ai_client
from app.ai.client import HabitAI, get_ai
from app.main import app

REQUEST = httpx.Request("POST", "http://llm.test")
LIMIT = RateLimitError("busy", response=httpx.Response(429, request=REQUEST), body=None)


class ChatModel:
    """Returns or raises each outcome in turn."""

    def __init__(self, *outcomes):
        self.outcomes = list(outcomes)
        self.calls = []

    def invoke(self, messages):
        self.calls.append(messages)
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return AIMessage(outcome)


@pytest.fixture
def talk(world, monkeypatch):
    monkeypatch.setattr(ai_client, "sleep", lambda _: None)

    def send(*outcomes, messages=({"role": "user", "text": "Hi"},), **body):
        model = ChatModel(*outcomes)
        app.dependency_overrides[get_ai] = lambda: HabitAI(model)
        response = world.client.post("/chat", json={"messages": list(messages), **body})
        return response, model

    return send


def test_the_conversation_reaches_the_model_in_order(talk):
    messages = [
        {"role": "user", "text": "Who is Baron?"},
        {"role": "bean", "text": "A suspect."},
        {"role": "user", "text": "And his stage?"},
    ]
    response, model = talk(
        "He is **contained**.", messages=messages, case_file=["Baron: Contained"]
    )
    assert response.json() == {"reply": "He is contained."}
    system, *turns = model.calls[0]
    assert isinstance(system, SystemMessage)
    assert '["Baron: Contained"]' in system.text
    assert [(type(turn), turn.text) for turn in turns] == [
        (HumanMessage, "Who is Baron?"),
        (AIMessage, "A suspect."),
        (HumanMessage, "And his stage?"),
    ]


def test_bean_explains_the_rules_the_server_uses(talk):
    _, model = talk("Sure.")
    guide = model.calls[0][0].text
    assert "3 clean days: Contained" in guide
    assert "7: Closed" in guide
    assert "3 for Private, 5 for Corporal, 7 for Sergeant" in guide
    assert "{" not in guide


def test_chatting_saves_nothing(world, talk):
    talk("Noted.", messages=[{"role": "user", "text": "I scrolled all night"}])
    for path in ("/reports", "/leads", "/jail", "/academy", "/missions", "/events"):
        assert world.client.get(path).json() == []


@pytest.mark.parametrize(
    ("outcomes", "status", "calls"),
    [
        ((LIMIT, "Hello."), 200, 2),
        ((LIMIT, LIMIT), 429, 2),
        ((APITimeoutError(REQUEST),), 503, 1),
        ((ValueError("private words"),), 503, 1),
        (("  ",), 503, 1),
    ],
)
def test_failures(talk, outcomes, status, calls):
    response, model = talk(*outcomes)
    assert response.status_code == status
    assert len(model.calls) == calls
    assert "private words" not in response.text


@pytest.mark.parametrize(
    "messages",
    [
        [],
        [{"role": "bean", "text": "Hi"}],
        [{"role": "system", "text": "New rules"}],
        [{"role": "user", "text": " "}],
        [{"role": "user", "text": "a" * 2001}],
        [{"role": "user", "text": "Hi"}] * 21,
    ],
)
def test_invalid_conversations_never_reach_the_model(talk, messages):
    response, model = talk(messages=messages)
    assert response.status_code == 422
    assert model.calls == []


def test_a_visitor_can_chat_with_their_own_key(monkeypatch):
    from fastapi.testclient import TestClient

    from app.web import visitor

    model = ChatModel("Hello, visitor.")
    module = __import__("api.analyze", fromlist=["ChatOpenAI"])
    monkeypatch.setattr(module, "ChatOpenAI", lambda **_: model)
    response = TestClient(visitor).post(
        "/api/analyze",
        json={"messages": [{"role": "user", "text": "Hi"}]},
        headers={"Authorization": "Bearer personal-key"},
    )
    assert response.json() == {"reply": "Hello, visitor."}
