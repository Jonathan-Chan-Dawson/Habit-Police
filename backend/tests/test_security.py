import json
import time
from types import SimpleNamespace
from uuid import uuid4

import jwt
import psycopg
import pytest
from conftest import habit
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from app import auth
from app.config import Settings, get_settings
from app.main import app

URL = "https://example.supabase.co"
SECRET = "test-secret-that-is-at-least-32-bytes-long"
TABLES = ("reports", "leads", "evidence", "characters", "missions", "case_events")


@pytest.fixture
def client_with():
    def make(**values):
        app.dependency_overrides = {get_settings: lambda: Settings(_env_file=None, **values)}
        return TestClient(app)

    yield make
    app.dependency_overrides = {}


def token(key=SECRET, algorithm="HS256", **changes):
    claims = {
        "sub": str(uuid4()),
        "aud": "authenticated",
        "iss": f"{URL}/auth/v1",
        "exp": time.time() + 60,
    }
    return jwt.encode(claims | changes, key, algorithm=algorithm, headers={"kid": "test"})


def verify(value, **settings):
    values = {"supabase_url": URL, "supabase_jwt_secret": SECRET} | settings
    return auth._verify(value, Settings(_env_file=None, **values))


def test_health_needs_no_token(client_with):
    assert client_with().get("/health").json() == {"status": "ok"}


def test_token_is_required_outside_dev_mode(client_with):
    client = client_with(dev_mode=False, supabase_url=URL)
    assert client.get("/leads").status_code == 401
    assert client.get("/leads", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_dev_mode_does_not_accept_a_bad_token(client_with):
    client = client_with(dev_mode=True, supabase_url=URL)
    assert client.get("/leads", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_dev_mode_uses_the_dev_user():
    settings = Settings(_env_file=None, dev_mode=True)
    assert auth.current_user_id(None, settings) == settings.dev_user_id


def test_valid_tokens(monkeypatch):
    user_id = uuid4()
    assert verify(token(sub=str(user_id))) == user_id

    key = ec.generate_private_key(ec.SECP256R1())
    jwks = SimpleNamespace(get_signing_key_from_jwt=lambda _: SimpleNamespace(key=key.public_key()))
    monkeypatch.setattr(auth, "_jwks_client", lambda _: jwks)
    assert verify(token(key, "ES256", sub=str(user_id))) == user_id
    with pytest.raises(jwt.InvalidSignatureError):
        verify(token(ec.generate_private_key(ec.SECP256R1()), "ES256"))


@pytest.mark.parametrize(
    "bad",
    [
        {"exp": 1},
        {"aud": "anon"},
        {"iss": "https://evil.example/auth/v1"},
        {"key": "another-secret-that-is-32-bytes-long!"},
    ],
)
def test_bad_tokens_are_rejected(bad):
    with pytest.raises(jwt.PyJWTError):
        verify(token(**bad))


def test_hs256_is_rejected_when_no_secret_is_configured():
    with pytest.raises(jwt.InvalidTokenError):
        verify(token(), supabase_jwt_secret="")


def test_row_level_security(world, conn, make_user):
    """What a client holding the public Supabase key can do directly in the database."""
    world.promoted(habit())

    def counts(user_id):
        with conn.transaction():
            conn.execute("set local role authenticated")
            claims = json.dumps({"sub": str(user_id)})
            conn.execute("select set_config('request.jwt.claims', %s, true)", (claims,))
            return [
                conn.execute(f"select count(*) as n from {table}").fetchone()["n"]
                for table in TABLES
            ]

    assert counts(world.user_id) == [3, 1, 3, 1, 3, 1]
    assert counts(make_user()) == [0, 0, 0, 0, 0, 0]
    for table in TABLES:
        with pytest.raises(psycopg.errors.InsufficientPrivilege), conn.transaction():
            conn.execute("set local role authenticated")
            conn.execute(f"delete from {table}")


def test_two_authenticated_shifts_survive_reconnect(world, database_url, make_user):
    """Exercise the consumer API with local signed sessions and a real database."""
    from app import db

    del app.dependency_overrides[auth.current_user_id]
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None, dev_mode=False, supabase_url=URL, supabase_jwt_secret=SECRET
    )
    owner = {"Authorization": "Bearer " + token(sub=str(world.user_id))}
    other = {"Authorization": "Bearer " + token(sub=str(make_user()))}
    client = world.client
    client.headers.update(owner)
    recruit = client.post("/characters", json={"kind": "recruit", "habit": "Reading"}).json()
    suspect = client.post("/characters", json={"kind": "suspect", "habit": "Scrolling"}).json()
    practice = "/reports/practice/" + recruit["id"]
    incident = "/reports/incident/" + suspect["id"]
    for action in [practice, incident]:
        assert client.post(action).status_code == 200
        assert client.post(action, headers=other).status_code == 404
    mission = client.post(
        "/missions",
        headers={"Idempotency-Key": "two-sessions"},
        json={
            "text": "Read a page",
            "minutes": 2,
            "plan": {"people": [recruit["id"]]},
            "start": True,
        },
    ).json()
    world.finish(mission)
    path = "/characters/" + recruit["id"]
    assert client.post(path + "/archive").json()["archived"]
    db.close_pool()
    db.open_pool(database_url)
    fresh = TestClient(app, headers=other)
    for route in ("/reports", "/missions", "/jail", "/academy", "/events"):
        assert fresh.get(route).json() == []
    fresh.headers.update(owner)
    assert fresh.get("/academy").json()[0]["archived"]
    restored = fresh.post(path + "/restore").json()
    assert not restored["archived"]
    assert restored["practice_days"] == 1
    assert restored["last_seen"] == restored["last_practice"] == "2026-12-01"
    assert fresh.get(path).json()["practice_days"] == 1
    assert len(fresh.get("/reports").json()) == 2
    assert fresh.get("/missions").json()[0]["result"] == "worked"
