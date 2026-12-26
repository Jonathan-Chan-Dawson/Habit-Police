"""Temporary V4 preview access. Quotas contain no messages, credentials or raw addresses."""

import hashlib
import hmac
import os
import secrets
import time
from ipaddress import ip_address

import httpx
from fastapi import HTTPException, Request

MODEL = "qwen/qwen3.7-max:free"
PROVIDER = "https://api.xkiro.com/v1"
COOKIE = "__Host-hp-judge"
SESSION_LIMIT = 20
LEDGER = "judge-v4.json"


def signature(value: str) -> str:
    return hmac.new(os.environ["JUDGE_SECRET"].encode(), value.encode(), hashlib.sha256).hexdigest()


def session(request: Request, *, opening: bool = False) -> str:
    host = os.getenv("VERCEL_URL", "")
    if not (
        host
        and os.getenv("VERCEL_ENV") == "preview"
        and os.getenv("VERCEL_GIT_COMMIT_REF") == "habit-police-v4"
        and request.headers.get("origin") == "https://" + host
        and request.headers.get("host") == host
        and os.getenv("JUDGE_XKIRO_KEY")
        and os.getenv("JUDGE_SECRET")
        and os.getenv("BLOB_READ_WRITE_TOKEN")
        and time.time() < int(os.getenv("JUDGE_END", "0"))
    ):
        raise HTTPException(403)
    sid, _, mac = request.cookies.get(COOKIE, "").partition(".")
    if sid and mac.isascii() and hmac.compare_digest(signature("session:" + sid), mac):
        return sid
    if opening and hmac.compare_digest(
        signature("invitation").encode(), request.headers.get("x-judge-pass", "").encode()
    ):
        return secrets.token_hex(16)
    raise HTTPException(403)


def update(events: list, now: int, sid: str, ip: str, finish: bool) -> int:
    # Each reservation counts even on errors. A crashed function releases its lock by timeout.
    mine = [e for e in events if e["session"] == sid]
    if finish:
        if mine:
            mine[-1]["busy"] = False
        return SESSION_LIMIT - len(mine)
    today = [e for e in events if e["at"] // 86400 == now // 86400]
    if len(mine) >= SESSION_LIMIT or len(today) >= 125 or sum(e["ip"] == ip for e in today) >= 40:
        raise HTTPException(429, "quota")
    if any(e["busy"] and e["at"] > now - 65 for e in mine):
        raise HTTPException(429, "busy")
    if sum(e["ip"] == ip and e["at"] > now - 60 for e in events) >= 6:
        raise HTTPException(429, "slow")
    events.append({"session": sid, "ip": ip, "at": now, "busy": True})
    return SESSION_LIMIT - len(mine) - 1


async def reserve(client: httpx.AsyncClient, request: Request, sid: str, *, finish=False) -> int:
    """Atomic compare-and-set across cold starts. Never call the model on storage failure."""
    ip = str(ip_address(request.headers["x-vercel-forwarded-for"]))
    token = os.environ["BLOB_READ_WRITE_TOKEN"]
    store = token.split("_")[3]
    auth = {"Authorization": "Bearer " + token}
    # The Python SDK lacks conditional PUT. Use the same v13 protocol as @vercel/blob.
    for _ in range(4):
        previous = await client.get(
            f"https://{store}.private.blob.vercel-storage.com/{LEDGER}?cache=0", headers=auth
        )
        headers = {
            **auth,
            "x-vercel-blob-store-id": store,
            "x-api-version": "13",
            "x-vercel-blob-access": "private",
            "x-add-random-suffix": "0",
            "x-allow-overwrite": "0",
            "x-content-type": "application/json",
        }
        if previous.status_code == 404:
            if finish:
                raise HTTPException(503)
            events = []
        else:
            previous.raise_for_status()
            events = previous.json()
            headers.update({"x-if-match": previous.headers["etag"], "x-allow-overwrite": "1"})
        left = update(
            events,
            int(time.time()),
            signature("id:" + sid)[:24],
            signature("ip:" + ip)[:24],
            finish,
        )
        saved = await client.put(
            "https://vercel.com/api/blob/",
            params={"pathname": LEDGER},
            headers=headers,
            json=events,
        )
        if saved.status_code in (409, 412):
            continue
        saved.raise_for_status()
        return left
    raise HTTPException(503)


async def free_key(client: httpx.AsyncClient) -> str:
    """Reject catalog changes and leave headroom for other users of the free account."""
    catalog = await client.get(PROVIDER + "/models")
    catalog.raise_for_status()
    if not any(
        m["id"] == MODEL
        and m.get("access_tier") == "free"
        and m["pricing"]["input"] == m["pricing"]["output"] == 0
        for m in catalog.json()["data"]
    ):
        raise HTTPException(503)
    key = os.environ["JUDGE_XKIRO_KEY"]
    usage = await client.get(PROVIDER + "/usage", headers={"Authorization": "Bearer " + key})
    usage.raise_for_status()
    if usage.json()["free_tokens"]["remaining"] < 50000:
        raise HTTPException(429, "quota")
    return key
