"""No shared credentials, Blob writes or paid requests in these tests."""

import asyncio
from types import SimpleNamespace

import httpx
import pytest
from fastapi import HTTPException

from app.ai import judge


def test_session_requires_invitation_and_preview(monkeypatch):
    host = "test.vercel.app"
    for key, value in {
        "JUDGE_SECRET": "example",
        "JUDGE_XKIRO_KEY": "sample",
        "JUDGE_END": "2100000000",
        "BLOB_READ_WRITE_TOKEN": "dummy",
        "VERCEL_ENV": "preview",
        "VERCEL_URL": host,
        "VERCEL_GIT_COMMIT_REF": "habit-police-v4",
    }.items():
        monkeypatch.setenv(key, value)
    request = SimpleNamespace(headers={"origin": "https://" + host, "host": host}, cookies={})
    with pytest.raises(HTTPException):
        judge.session(request, opening=True)
    request.headers["x-judge-pass"] = judge.signature("invitation")
    sid = judge.session(request, opening=True)
    request.headers.pop("x-judge-pass")
    request.cookies[judge.COOKIE] = sid + "." + judge.signature("session:" + sid)
    assert judge.session(request) == sid
    for name, value in (
        ("VERCEL_ENV", "production"),
        ("VERCEL_GIT_COMMIT_REF", "main"),
        ("VERCEL_GIT_COMMIT_REF", "habit-police-v3"),
        ("JUDGE_END", "1"),
    ):
        with monkeypatch.context() as patch:
            patch.setenv(name, value)
            with pytest.raises(HTTPException):
                judge.session(request)
    request.headers["origin"] = "https://elsewhere.example"
    with pytest.raises(HTTPException):
        judge.session(request)


def test_one_active_request_and_stale_leases():
    log = []
    assert judge.update(log, 0, "s", "ip", False) == 19
    with pytest.raises(HTTPException) as err:
        judge.update(log, 1, "s", "ip", False)
    assert err.value.detail == "busy"
    assert judge.update(log, 66, "s", "ip", False) == 18


@pytest.mark.parametrize(
    "limit,delay,sessions,ips", [(6, 1, 6, 1), (20, 61, 1, 1), (40, 61, 40, 1), (125, 61, 125, 125)]
)
def test_limits(limit, delay, sessions, ips):
    log = []
    for i in range(limit):
        for finish in (False, True):
            judge.update(log, i * delay, str(i % sessions), str(i % ips), finish)
    with pytest.raises(HTTPException) as err:
        judge.update(log, limit * delay, "0", "0", False)
    assert err.value.status_code == 429
    assert len(log) == limit
    if limit != 20:
        assert judge.update(log, 86400, "new", "0", False) == 19


@pytest.mark.parametrize("cost,remaining", [(1, 500000), (0, 49999)])
def test_no_paid_fallback(monkeypatch, cost, remaining):
    monkeypatch.setenv("JUDGE_XKIRO_KEY", "synthetic")

    def handler(request):
        if request.url.path.endswith("/models"):
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "id": judge.MODEL,
                            "access_tier": "free",
                            "pricing": {"input": 0, "output": cost},
                        }
                    ]
                },
            )
        return httpx.Response(200, json={"free_tokens": {"remaining": remaining}})

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            await judge.free_key(client)

    with pytest.raises(HTTPException):
        asyncio.run(run())
