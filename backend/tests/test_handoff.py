"""What the frontend asked for: duplicate protection, portraits, missions and the case timeline."""

from conftest import habit

BAD = habit("scrolling")
GOOD = habit("walking", kind="good", quote="walking")
BODY = {"text": "scrolling and walking", "mood": 3}


def send(world, key, body=BODY):
    return world.client.post("/reports", json=body, headers={"Idempotency-Key": key})


def test_a_retry_with_the_same_key_returns_the_first_result(world):
    world.analysis(BAD)
    first = send(world, "key-1")
    assert first.status_code == 201
    assert "Idempotent-Replayed" not in first.headers
    calls = len(world.model.calls)

    again = send(world, "key-1")
    assert again.status_code == 201
    assert again.headers["Idempotent-Replayed"] == "true"
    assert again.json() == first.json()
    assert len(world.model.calls) == calls
    assert len(world.client.get("/reports").json()) == 1
    assert world.leads()[0]["evidence_count"] == 1


def test_a_replay_keeps_the_announcement_and_character_updates(world):
    world.report_days(2, BAD)
    world.next_day()
    world.analysis(BAD)
    first = send(world, "third-day").json()
    assert first["newly_ready_leads"][0]["announcement"] == "Suspect found!"
    assert send(world, "third-day").json() == first


def test_a_key_cannot_be_reused_for_a_different_report(world):
    world.analysis()
    assert send(world, "key-1").status_code == 201
    assert send(world, "key-1", {**BODY, "mood": 4}).status_code == 409
    assert send(world, "key-1", {**BODY, "text": "something else"}).status_code == 409
    assert len(world.client.get("/reports").json()) == 1


def test_a_key_works_again_after_an_ai_failure(world):
    world.model.error = RuntimeError("provider is down")
    assert send(world, "key-1").status_code == 503
    world.model.error = None
    world.analysis()
    assert send(world, "key-1").status_code == 201
    assert len(world.client.get("/reports").json()) == 1


def test_keys_belong_to_one_user(world, make_user):
    world.analysis()
    first = send(world, "key-1").json()
    world.user_id = make_user()
    second = send(world, "key-1").json()
    assert second["report_id"] != first["report_id"]


def test_flagged_reports_are_replayed_too(world):
    world.analysis(safety=True, reply="Please reach out.")
    first = send(world, "key-1").json()
    assert first["safety_flag"] is True
    assert send(world, "key-1").json() == first


def test_bad_keys_are_rejected(world):
    world.analysis()
    assert send(world, "").status_code == 422
    assert send(world, "x" * 101).status_code == 422


def test_reports_without_a_key_still_work(world):
    world.report()
    world.report()
    assert len(world.client.get("/reports").json()) == 2


def test_characters_have_a_portrait_key(world):
    suspect = world.promoted(BAD)
    recruit = world.promoted(GOOD)
    assert suspect["portrait_key"] == "scroll"
    assert recruit["portrait_key"] == "strong"
    assert world.client.get("/jail").json()[0]["portrait_key"] == "scroll"
    assert world.client.get("/academy").json()[0]["portrait_key"] == "strong"


def test_missions_across_characters(world):
    mission = world.promoted(BAD)["missions"][0]
    assert [m["id"] for m in world.client.get("/missions").json()] == [mission["id"]]
    assert len(world.client.get("/missions", params={"status": "open"}).json()) == 1
    world.client.post(f"/missions/{mission['id']}/result", json={"result": "worked"})
    following = world.client.get("/missions", params={"status": "open"}).json()
    assert [m["text"] for m in following] == ["Read a page"]
    assert world.client.get("/missions", params={"status": "done"}).json()[0]["result"] == "worked"
    assert world.client.get("/missions", params={"status": "late"}).status_code == 422


def test_case_timeline(world):
    suspect = world.promoted(BAD)
    mission = suspect["missions"][0]
    world.client.post(f"/missions/{mission['id']}/result", json={"result": "partly"})
    # Repeating the same result must not add a second entry.
    world.client.post(f"/missions/{mission['id']}/result", json={"result": "partly"})
    for _ in range(3):
        world.next_day()
        contained = world.report()
    assert contained["character_updates"][0]["event"] == "contained"

    timeline = world.client.get("/events").json()
    assert [e["event"] for e in timeline] == ["contained", "mission_done", "opened"]
    assert {e["character_id"] for e in timeline} == {suspect["id"]}
    assert timeline[0]["character_name"] == "Baron Von Scroll"
    assert timeline[0]["character_kind"] == "suspect"
    assert timeline[0]["report_id"] == contained["report_id"]
    assert (timeline[1]["mission_id"], timeline[1]["result"]) == (mission["id"], "partly")
    assert timeline[2]["report_id"] is None
    assert len(world.client.get("/events", params={"limit": 1}).json()) == 1
    assert world.client.get("/events", params={"limit": 0}).status_code == 422


def test_rank_ups_are_in_the_timeline(world):
    world.promoted(GOOD)
    for _ in range(2):
        world.next_day()
        world.report(GOOD)
    assert [e["event"] for e in world.client.get("/events").json()] == ["rank_up", "opened"]


def test_users_cannot_see_each_others_missions_or_timeline(world, make_user):
    world.promoted(BAD)
    world.user_id = make_user()
    assert world.client.get("/missions").json() == []
    assert world.client.get("/events").json() == []
