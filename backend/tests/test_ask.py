import json
from uuid import uuid4

import httpx
import pytest
from conftest import habit
from openai import RateLimitError

from app.ai.models import clean_question
from app.services.reports import SAFETY_REPLY

STEP = {"text": "Put the phone in a drawer", "minutes": 5}


def payload(world):
    return json.loads(world.model.calls[-1][1][1].content)


def saved(world):
    paths = ("/reports", "/leads", "/jail", "/academy", "/missions", "/events")
    return [world.client.get(path).json() for path in paths]


@pytest.mark.parametrize("intent", ["advice", "investigate", "mission"])
def test_asking_saves_nothing(world, intent):
    suspect = world.promoted(habit())
    before = saved(world)
    world.next_day()
    answer = world.ask(
        intent,
        "Why was I scrolling?",
        {"mission": STEP, "character_id": suspect["id"]},
        reference={"kind": "case", "id": suspect["id"]},
    )
    assert answer["reply"] == "Try the hallway."
    assert (answer["mission"] is not None) == (intent == "mission")
    assert saved(world) == before


def test_an_old_report_never_logs_a_new_incident(world):
    """Not through /ask, and not as a normal report, even if the AI returns habits for it."""
    old = world.report(habit())
    world.next_day()
    world.ask(text="Why was I scrolling?", reference={"kind": "report", "id": old["report_id"]})
    assert payload(world)["reference"]["kind"] == "earlier_report"
    assert payload(world)["reference"]["report_date"] == "2026-12-01"

    again = world.report(habit(), text="Remember I was scrolling?", is_report=False)
    assert again["counted"] is False
    assert again["response_type"] == "reply_only"
    assert again["habits_found"] == []
    lead = world.leads()[0]
    assert (lead["evidence_count"], lead["last_seen"]) == (1, "2026-12-01")


def test_a_question_is_not_a_clean_day_and_finishes_no_mission(world):
    suspect = world.promoted(habit())
    mission = suspect["missions"][0]
    for _ in range(3):
        world.next_day()
        world.report(text="How do I stop?", is_report=False, missions=[(mission["id"], "worked")])
    character = world.client.get("/jail").json()[0]
    assert (character["clean_days"], character["status"]) == (0, "investigating")
    assert [m["id"] for m in world.client.get("/missions?status=open").json()] == [mission["id"]]
    world.report(text="A calm day")
    # An unrelated report cannot establish progress on this specific suspect.
    assert world.client.get("/jail").json()[0]["clean_days"] == 0
    world.finish(mission)
    assert world.client.get("/jail").json()[0]["clean_days"] == 1


def test_ask_sends_the_attached_case(world):
    suspect = world.promoted(habit())
    for kind, id_ in (("case", suspect["id"]), ("mission", suspect["missions"][0]["id"])):
        world.ask(reference={"kind": kind, "id": id_})
        reference = payload(world)["reference"]
        assert reference["name"] == suspect["name"]
        assert len(reference["evidence"]) == 3
    assert reference["attached_mission"]["text"] == suspect["missions"][0]["text"]


def test_references_must_belong_to_the_user(world, make_user):
    suspect = world.promoted(habit())
    report = world.client.get("/reports").json()[0]
    calls = len(world.model.calls)
    world.user_id = make_user()
    references = {
        "case": suspect["id"],
        "mission": suspect["missions"][0]["id"],
        "report": report["id"],
    }
    for kind, id_ in references.items():
        world.ask(reference={"kind": kind, "id": id_}, status=404)
    assert len(world.model.calls) == calls
    url = f"/characters/{suspect['id']}/missions"
    assert world.client.post(url, json=STEP).status_code == 404


def test_a_mission_is_only_offered_for_a_known_character(world):
    suspect = world.promoted(habit())
    assert world.ask("mission", answer={"mission": STEP})["mission"] is None
    made_up = {"mission": STEP, "character_id": str(uuid4())}
    assert world.ask("mission", answer=made_up)["mission"] is None
    known = {"mission": STEP, "character_id": suspect["id"]}
    offer = world.ask("mission", answer=known)["mission"]
    assert offer == {"character_id": suspect["id"], "character_name": suspect["name"], **STEP}


def test_an_accepted_mission_comes_first_and_the_old_one_waits(world):
    suspect = world.promoted(habit())
    url, first = f"/characters/{suspect['id']}/missions", suspect["missions"][0]
    accepted = world.client.post(url, json=STEP)
    assert accepted.status_code == 201
    assert world.client.post(url, json=STEP).json()["id"] == accepted.json()["id"]
    is_open = world.client.get("/missions?status=open").json()
    assert [m["text"] for m in is_open] == [STEP["text"]]
    assert world.finish(accepted.json())["next_mission"]["id"] == first["id"]


def test_a_started_mission_is_never_replaced(world):
    suspect = world.promoted(habit())
    mission = suspect["missions"][0]
    world.client.post(f"/missions/{mission['id']}/start")
    url = f"/characters/{suspect['id']}/missions"
    assert world.client.post(url, json=STEP).status_code == 409
    assert world.client.get("/missions?status=open").json()[0]["id"] == mission["id"]


def test_a_question_can_be_skipped_and_is_asked_once(world):
    question = "What happened just before?"
    report = world.report(habit(), follow_up=question)
    assert report["follow_up"] == question
    world.next_day()
    # Skipping needs no call: the next report works as usual.
    assert world.report(habit())["follow_up"] is None

    assert world.ask(answer={"follow_up": question})["follow_up"] == question
    follow_up_to = {"text": "scrolling", "question": question}
    answer = world.ask(text="I was bored", answer={"follow_up": "Why?"}, follow_up_to=follow_up_to)
    assert answer["follow_up"] is None
    assert payload(world)["follow_up_to"] == follow_up_to


def test_unsafe_requests_get_a_caring_reply_only(world):
    suspect = world.promoted(habit())
    extras = {"mission": STEP, "character_id": suspect["id"], "follow_up": "Why?"}
    unsafe = {"reply": " ", "safety_flag": True, **extras}
    assert world.ask("mission", answer=unsafe) == {
        "reply": SAFETY_REPLY,
        "safety_flag": True,
        "follow_up": None,
        "mission": None,
    }
    assert world.report(safety=True, follow_up="Why?")["follow_up"] is None


def test_the_rate_limit_has_its_own_status_and_saves_nothing(world, monkeypatch):
    monkeypatch.setattr("app.ai.client.sleep", lambda _: None)
    request = httpx.Request("POST", "https://ai.test")
    limited = httpx.Response(429, request=request)
    world.model.error = RateLimitError("private report text", response=limited, body=None)
    for path, body in (("/reports", {"mood": 3}), ("/ask", {"intent": "advice"})):
        response = world.client.post(path, json={"text": "scrolling", **body})
        assert response.status_code == 429
        assert "private" not in response.text
    assert world.client.get("/reports").json() == []


def test_habits_say_how_many_days_are_left(world):
    results = world.report_days(3, habit())
    found = [r["habits_found"][0] for r in results]
    assert [(h["distinct_days"], h["days_left"]) for h in found] == [(1, 2), (2, 1), (3, 0)]


@pytest.mark.parametrize(
    "body",
    [
        {"intent": "gossip", "text": "hi"},
        {"intent": "advice", "text": " "},
        {"intent": "advice", "text": "hi\x00"},
        {"intent": "advice", "text": "hi", "mood": 9},
        {"intent": "advice", "text": "hi", "reference": {"kind": "case", "id": "nope"}},
    ],
)
def test_invalid_requests_never_reach_the_ai(world, body):
    assert world.client.post("/ask", json=body).status_code == 422
    assert world.model.calls == []


def test_clean_question():
    assert clean_question(" Why? ") == "Why?"
    assert clean_question("کیوں؟") == "کیوں؟"
    for unusable in (None, "", "null", "Tell me more.", "x" * 300 + "?"):
        assert clean_question(unusable) is None


def count(world, report, *habits, status=200, **kwargs):
    world.analysis(*habits, **kwargs)
    response = world.client.post(f"/reports/{report['report_id']}/count")
    assert response.status_code == status, response.text
    return response.json()


def test_the_user_can_count_a_misread_report(world):
    world.report_days(2, habit())
    world.next_day()
    misread = world.report(text="scrolling again, right?", is_report=False)
    world.next_day()
    # The AI may still insist that it is a question. The user has the last word.
    counted = count(world, misread, habit(), is_report=False)
    assert (counted["report_id"], counted["counted"]) == (misread["report_id"], True)
    assert counted["newly_ready_leads"][0]["announcement"] == "Suspect found!"
    # It counts for the day it was written, not for today.
    assert world.leads()[0]["last_seen"] == "2026-12-03"
    sent = payload(world)
    assert sent["today_report"]["confirmed"] is True
    assert sent["today_report"]["date"] == "2026-12-03"
    assert len(sent["recent_reports"]) == 2  # without the message itself

    calls = len(world.model.calls)
    assert count(world, misread) == counted
    assert len(world.model.calls) == calls
    assert world.leads()[0]["evidence_count"] == 3
    assert len(world.client.get("/reports").json()) == 3


def test_counting_gives_back_a_clean_day_and_a_mission_result(world):
    suspect = world.promoted(habit())
    mission = suspect["missions"][0]
    world.next_day()
    misread = world.report(text="I tried it, did it work?", is_report=False)
    result = count(world, misread, missions=[(mission["id"], "worked")])
    assert [m["id"] for m in result["missions_done"]] == [mission["id"]]
    assert world.client.get("/jail").json()[0]["clean_days"] == 1


def test_counting_keeps_a_flagged_message_apart(world):
    misread = world.report(text="a painful day?", is_report=False)
    result = count(world, misread, habit(quote="day"), safety=True, reply="I'm glad you told me.")
    assert result["safety_flag"] is True
    assert world.leads() == []
    assert world.client.get("/reports").json()[0]["safety_flag"] is True


def test_only_the_owner_can_count_a_report_and_a_failure_changes_nothing(world, make_user):
    misread = world.report(text="scrolling?", is_report=False)
    owner = world.user_id
    world.user_id = make_user()
    count(world, misread, status=404)
    world.user_id = owner
    world.model.error = RuntimeError("provider is down")
    count(world, misread, status=503)
    world.model.error = None
    assert count(world, misread, habit())["habits_found"][0]["quote"] == "scrolling"
