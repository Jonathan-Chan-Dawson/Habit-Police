import json

import pytest
from conftest import habit

from app.ai.models import ReportAnalysis
from app.services.reports import SAFETY_REPLY, find_quote, normalize_key


def test_first_mention_adds_evidence_but_no_character(world):
    result = world.report(habit())
    assert result["reply"] == "Noted."
    assert result["response_type"] == "evidence_added"
    assert result["habits_found"][0]["quote"] == "scrolling"
    assert result["newly_ready_leads"] == []
    assert world.leads()[0]["status"] == "tracking"
    assert world.client.get("/jail").json() == []


@pytest.mark.parametrize(
    ("kind", "announcement"), [("bad", "Suspect found!"), ("good", "Recruit found!")]
)
def test_lead_is_ready_on_the_third_day_and_announced_once(world, kind, announcement):
    results = world.report_days(4, habit(kind=kind))
    assert [len(r["newly_ready_leads"]) for r in results] == [0, 0, 1, 0]
    assert results[2]["newly_ready_leads"][0]["announcement"] == announcement
    assert len(world.leads(status="ready")) == 1


def test_many_reports_on_one_day_are_not_enough(world):
    for _ in range(4):
        assert world.report(habit())["newly_ready_leads"] == []
    lead = world.leads()[0]
    assert (lead["evidence_count"], lead["distinct_days"]) == (4, 1)


def test_day_follows_the_users_timezone(world):
    world.now = world.now.replace(hour=20)
    world.analysis(habit())
    for timezone in ("UTC", "Asia/Karachi"):
        body = {"text": "scrolling", "mood": 3, "timezone": timezone}
        assert world.client.post("/reports", json=body).status_code == 201
    assert world.leads()[0]["distinct_days"] == 2


def test_reply_only_report(world):
    result = world.report(response_type="reply_only")
    assert result["response_type"] == "reply_only"
    assert world.leads() == []


@pytest.mark.parametrize(
    "bad", [habit(confidence=0.59), habit(quote="words never written"), habit(key="!!")]
)
def test_unreliable_habits_are_skipped(world, bad):
    result = world.report(bad)
    assert result["habits_found"] == []
    assert result["response_type"] == "reply_only"
    assert world.leads() == []


def test_existing_lead_is_reused_by_id_and_by_key(world):
    world.report(habit("scrolling"))
    lead_id = world.leads()[0]["id"]
    world.report(habit("doomscrolling", match=lead_id), habit("Scrolling"))
    leads = world.leads()
    assert len(leads) == 1
    assert leads[0]["evidence_count"] == 2


def test_another_users_lead_id_is_ignored(world, make_user):
    world.report(habit())
    first_user, lead_id = world.user_id, world.leads()[0]["id"]
    world.user_id = make_user()
    world.report(habit("doomscrolling", match=lead_id))
    assert [lead["habit_key"] for lead in world.leads()] == ["doomscrolling"]
    world.user_id = first_user
    assert world.leads()[0]["evidence_count"] == 1


def test_ai_receives_known_habits_and_the_last_seven_reports(world):
    world.report_days(9, habit())
    schema, messages = world.model.calls[-1]
    payload = json.loads(messages[1].content)
    assert schema is ReportAnalysis
    assert payload["known_leads"][0]["habit_key"] == "scrolling"
    assert len(payload["recent_reports"]) == 7


def test_ai_failure_saves_nothing(world):
    world.model.error = RuntimeError("provider is down")
    response = world.client.post("/reports", json={"text": "scrolling", "mood": 3})
    assert response.status_code == 503
    assert world.client.get("/reports").json() == []


@pytest.mark.parametrize(
    "body",
    [
        {"text": "hi", "mood": 6},
        {"text": "hi", "mood": -1},
        {"text": "   ", "mood": 3},
        {"text": "hi", "mood": 3, "timezone": "Mars/Base"},
    ],
)
def test_invalid_reports_are_rejected_before_the_ai_call(world, body):
    assert world.client.post("/reports", json=body).status_code == 422
    assert world.model.calls == []


def test_history_is_newest_first(world):
    world.report(text="first")
    world.report(text="second")
    assert [r["text"] for r in world.client.get("/reports").json()] == ["second", "first"]


def test_safety_flag_discards_habits_even_if_the_ai_returns_them(world):
    result = world.report(habit(), safety=True, reply="I'm really glad you told me.")
    assert result["safety_flag"] is True
    assert result["reply"] == "I'm really glad you told me."
    assert result["response_type"] == "reply_only"
    assert result["habits_found"] == []
    assert world.leads() == []
    assert world.client.get("/reports").json()[0]["safety_flag"] is True


def test_safety_flag_with_empty_reply_uses_the_fallback(world):
    assert world.report(safety=True, reply=" ")["reply"] == SAFETY_REPLY


def test_flagged_report_is_not_sent_to_later_ai_calls(world):
    world.report(text="a painful day", safety=True)
    world.report(text="another day")
    payload = json.loads(world.model.calls[-1][1][1].content)
    assert payload["recent_reports"] == []


def test_find_quote_returns_the_reports_own_words():
    text = "I Didn’t sleep,\nstayed up  scrolling."
    assert find_quote(text, '"didn\'t sleep, stayed up scrolling."') == text[2:-1]
    assert find_quote(text, "slept well") is None
    assert find_quote(text, " ") is None


def test_normalize_key():
    assert normalize_key(" Late-Night  Scrolling! ") == "late_night_scrolling"
