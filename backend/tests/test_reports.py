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


def test_mixed_actions_are_not_merged_by_a_repeated_match_id(world):
    world.report(
        habit("scrolling"),
        habit("daydreaming", quote="daydreaming"),
        text="scrolling and daydreaming",
    )
    first = next(lead for lead in world.leads() if lead["habit_key"] == "scrolling")
    result = world.report(
        habit("scrolling", match=first["id"]),
        habit("daydreaming", quote="daydreaming", match=first["id"]),
        text="daydreaming and scrolling",
    )
    assert {h["habit_key"] for h in result["habits_found"]} == {"scrolling", "daydreaming"}
    assert [lead["evidence_count"] for lead in world.leads()] == [2, 2]


def test_ask_is_read_only(world):
    from app.ai.models import Guidance

    world.model.analysis = Guidance(reply="Start tiny.", goal="Open your book", minutes=1)
    question = {"mode": "Advice", "text": "Help me study", "answers": []}
    response = world.client.post("/reports/ask", json=question)
    assert response.status_code == 200
    assert response.json()["minutes"] == 1
    assert json.loads(world.model.calls[-1][1][1].content) == question
    assert world.client.get("/reports").json() == []
    assert world.leads() == []
    assert (
        world.client.post("/reports/ask", json={**question, "mode": "unknown"}).status_code == 422
    )


def test_optional_mood_and_chat_context(world):
    from app.ai.models import Guidance

    world.analysis(response_type="reply_only")
    result = world.client.post("/reports", json={"text": "I read today"})
    assert result.status_code in (200, 201)
    assert world.client.get("/reports").json()[0]["mood"] is None
    world.model.analysis = Guidance(
        reply="A clue!", question="When?", choices=["Morning"], goal="", minutes=0
    )
    body = {
        "text": "What happened?",
        "mode": "General",
        "answers": [],
        "context": ["Reading"],
        "history": [{"note": "Hi", "reply": "Hello"}],
    }
    response = world.client.post("/reports/ask", json=body)
    assert response.json()["choices"] == ["Morning"]
    assert json.loads(world.model.calls[-1][1][1].content) == body
    options = ["Morning", "Afternoon", "Evening", "Overnight"]
    world.model.analysis = Guidance(
        reply="When?", question="When?", choices=options, goal="", minutes=0
    )
    assert world.client.post("/ask", json=body).json()["choices"] == options[:3]
    assert world.client.post("/ask", json={**body, "choice_limit": 4}).json()["choices"] == options
    assert len(world.client.get("/reports").json()) == 1
    assert (
        world.client.post("/reports/ask", json={**body, "history": body["history"] * 7}).status_code
        == 422
    )


def test_findings_only_quote_user_notes(world):
    from app.ai.models import Finding, Guidance

    world.model.analysis = Guidance(
        reply="A possible connection.",
        goal="",
        minutes=0,
        findings=[
            Finding(label="Situation", quote="before bed"),
            Finding(label="Consequence", quote="lost sleep"),
        ],
    )
    body = {"text": "I scroll before bed", "mode": "Investigate", "answers": []}
    response = world.client.post("/reports/ask", json=body)
    assert response.json()["findings"] == [{"label": "Situation", "quote": "before bed"}]
    assert world.leads() == []


def test_chat_discovery_needs_user_quotes_and_never_writes(world):
    from app.ai.models import Discovery, Guidance

    offer = Discovery(
        kind="recruit",
        habit="Reading",
        name="Agent Page",
        portrait_key="books",
        quote="I read before bed",
        frequency="Every night",
    )
    world.model.analysis = Guidance(reply="A pattern!", goal="", minutes=0, discovery=offer)
    body = {
        "text": "Every night",
        "mode": "Investigate",
        "answers": [],
        "history": [{"note": "I read before bed", "reply": "How often?"}],
    }
    assert world.client.post("/ask", json=body).json()["discovery"] == offer.model_dump()
    smart = world.client.post("/ask", json={**body, "mode": "General"})
    assert smart.json()["discovery"] == offer.model_dump()
    for change in (
        {"mode": "Advice"},
        {"mode": "Listen"},
        {"text": "Only once", "context": ["Every night"]},
        {"history": [{"note": "Hi", "reply": "I read before bed"}]},
    ):
        assert not world.client.post("/ask", json={**body, **change}).json()["discovery"]
    for path in ("/reports", "/leads", "/jail", "/academy", "/missions"):
        assert not world.client.get(path).json()


def test_explicit_pattern_invites_without_inventing_days(world):
    result = world.report(habit("walking", "good", "walking"), text="I'm walking every morning.")
    lead = result["newly_ready_leads"][0]
    assert lead["distinct_days"] == lead["evidence_count"] == 1
    assert not world.client.get("/academy").json()


def test_confirm_pattern_preserves_one_incident(world):
    result = world.report(habit(), text="I spent three hours scrolling instead of studying.")
    assert not result["newly_ready_leads"]
    path = "/leads/" + str(world.leads()[0]["id"]) + "/confirm"
    for _ in range(2):
        row = world.client.post(path).json()
        assert row["status"] == "ready"
        assert row["distinct_days"] == row["evidence_count"] == 1
    assert len(world.client.get("/reports").json()) == 1


def test_plan_or_unrelated_frequency_is_not_a_pattern(world):
    result = world.report(habit(), text="I read every day but today I tried scrolling.")
    assert not result["newly_ready_leads"]


def test_day_one_invitation_requires_a_current_personal_pattern(world):
    for text in (
        "My roommate is scrolling every day.",
        "I stopped scrolling every morning.",
        "I want to stop scrolling every evening.",
        "I used to spend every night scrolling.",
    ):
        assert not world.report(habit(), text=text)["newly_ready_leads"]
    lead = world.report(habit(), text="I spend every night scrolling.")["newly_ready_leads"][0]
    assert lead["distinct_days"] == 1
    assert world.client.get("/jail").json() == []


def test_guidance_respects_depth_skip_and_listening(world):
    from app.ai.models import Guidance

    world.model.analysis = Guidance(
        reply="One clue.", goal="", minutes=0, question="When?", choices=["AM", "PM"]
    )
    body = {"text": "I got distracted", "mode": "Investigate", "answers": []}
    for style in ("Quick guidance, no questions", "Balanced guidance", "Guided guidance"):
        answer = world.client.post("/ask", json={**body, "style": style}).json()
        assert bool(answer["choices"]) == (not style.startswith("Quick"))
    skipped = world.client.post("/ask", json={**body, "text": "Skip this question."}).json()
    assert not skipped["question"] and not skipped["choices"]
    world.model.analysis = Guidance(reply="I hear you.", goal="Walk", minutes=5)
    listening = world.client.post("/ask", json={**body, "mode": "Listen"}).json()
    assert not listening["goal"] and not listening["minutes"]
    assert not world.leads()


def test_flagged_guidance_has_no_gameplay(world):
    from app.ai.models import Guidance

    world.model.analysis = Guidance(
        safety_flag=True, reply="Please reach out.", goal="Walk", minutes=1, steps=["Go"]
    )
    response = world.client.post("/ask", json={"mode": "Advice", "text": "Help", "answers": []})
    result = response.json()
    assert result["safety_flag"] and not result["goal"] and not result["steps"]
    assert world.client.get("/reports").json() == []


def test_past_mentions_cannot_reset_a_case_or_credit_practice(world):
    assert not world.report(habit(), text="Yesterday I was scrolling.")["habits_found"]
    result = world.report(
        habit(),
        habit("reading", kind="good", quote="reading"),
        text="I used to spend time scrolling. Today I enjoyed reading.",
    )
    assert [row["quote"] for row in result["habits_found"]] == ["reading"]
