"""Each test run gets its own throwaway database, so runs can happen side by side.

The only fake is the chat model. Everything else, including SQL, is real.
"""

import os
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from langchain_core.runnables import RunnableLambda
from psycopg.conninfo import make_conninfo
from psycopg.rows import dict_row

from app import db
from app.ai.client import HabitAI, get_ai
from app.ai.models import (
    DetectedHabit,
    Guidance,
    OfficerAnswer,
    PlannedMission,
    RecruitProfile,
    ReportAnalysis,
    SuspectProfile,
)
from app.auth import current_user_id
from app.clock import get_now
from app.config import Settings, get_settings
from app.main import app
from scripts.migrate_local import ensure_user, migrate

ADMIN_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:5433/postgres"
)


def plan(*texts):
    return [PlannedMission(text=text, minutes=5) for text in texts]


class FakeModel:
    """Stands in for ChatOpenAI. Set `analysis`, `answer` or `error` before a request."""

    def __init__(self):
        self.analysis = None
        self.answer = None
        self.error = None
        self.calls = []

    def with_structured_output(self, schema, method):
        def answer(messages):
            self.calls.append((schema, messages))
            if self.error:
                raise self.error
            if schema in (ReportAnalysis, Guidance):
                return self.analysis
            if schema is OfficerAnswer:
                return self.answer
            if schema is SuspectProfile:
                return SuspectProfile(
                    name="Baron Von Scroll",
                    description="He never sleeps.",
                    triggers=["Phone in bed"],
                    portrait_key="scroll",
                    missions=plan("Charge your phone in the hall", "Read a page", "Set an alarm"),
                )
            return RecruitProfile(
                name="Captain Stride",
                description="Always up early.",
                portrait_key="strong",
                missions=plan("Put your shoes by the door", "Walk one block"),
            )

        return RunnableLambda(answer)


def habit(key="scrolling", kind="bad", quote="scrolling", match=None, confidence=0.9):
    return DetectedHabit(
        habit_key=key,
        label=key.replace("_", " ").title(),
        kind=kind,
        quote=quote,
        matches_existing_id=match,
        confidence=confidence,
    )


class World:
    """One user talking to the API, with a clock the test controls."""

    def __init__(self, client, model, user_id):
        self.client = client
        self.model = model
        self.user_id = user_id
        self.now = datetime(2026, 12, 1, 12, tzinfo=UTC)

    def next_day(self, days=1):
        self.now += timedelta(days=days)

    def analysis(
        self,
        *habits,
        safety=False,
        response_type="evidence_added",
        reply="Noted.",
        missions=(),
        is_report=True,
        follow_up=None,
    ):
        self.model.analysis = ReportAnalysis(
            habits=list(habits),
            response_type=response_type,
            reply=reply,
            safety_flag=safety,
            mission_results=[{"mission_id": id_, "result": result} for id_, result in missions],
            is_report=is_report,
            follow_up=follow_up,
        )

    def ask(self, intent="advice", text="How do I stop?", answer=None, status=200, **body):
        answer = {"reply": "Try the hallway.", "safety_flag": False} | (answer or {})
        self.model.answer = OfficerAnswer(**answer)
        response = self.client.post("/ask", json={"intent": intent, "text": text, **body})
        assert response.status_code == status, response.text
        return response.json()

    def finish(self, mission, result="worked"):
        response = self.client.post(f"/missions/{mission['id']}/result", json={"result": result})
        assert response.status_code == 200, response.text
        return response.json()

    def report(self, *habits, text="scrolling and walking", **kwargs):
        self.analysis(*habits, **kwargs)
        response = self.client.post("/reports", json={"text": text, "mood": 3})
        assert response.status_code == 201, response.text
        return response.json()

    def report_days(self, count, *habits, **kwargs):
        """One report a day. The clock ends on the last reported day."""
        results = []
        for index in range(count):
            if index:
                self.next_day()
            results.append(self.report(*habits, **kwargs))
        return results

    def promoted(self, found):
        """Make a lead ready and promote it."""
        lead = self.report_days(3, found)[-1]["newly_ready_leads"][0]
        response = self.client.post(f"/leads/{lead['id']}/promote")
        assert response.status_code == 200, response.text
        return response.json()

    def leads(self, **params):
        return self.client.get("/leads", params=params).json()


@pytest.fixture(scope="session")
def database_url():
    name = f"habit_police_test_{os.getpid()}_{uuid4().hex[:6]}"
    with psycopg.connect(ADMIN_URL, autocommit=True, connect_timeout=5) as admin:
        admin.execute(f'create database "{name}"')
        url = make_conninfo(ADMIN_URL, dbname=name)
        try:
            migrate(url)
            yield url
        finally:
            admin.execute(f'drop database "{name}" with (force)')


@pytest.fixture
def conn(database_url):
    with psycopg.connect(database_url, row_factory=dict_row, autocommit=True) as connection:
        yield connection


@pytest.fixture
def make_user(conn):
    def make():
        user_id = uuid4()
        ensure_user(conn, user_id, "test@example.com")
        return user_id

    return make


@pytest.fixture
def world(database_url, make_user):
    model = FakeModel()
    db.open_pool(database_url)
    # Not used as a context manager, so the app's own startup never opens the real database.
    world = World(TestClient(app), model, make_user())
    app.dependency_overrides = {
        get_ai: lambda: HabitAI(model),
        get_now: lambda: world.now,
        get_settings: lambda: Settings(_env_file=None),
        current_user_id: lambda: world.user_id,
    }
    yield world
    app.dependency_overrides = {}
    db.close_pool()
