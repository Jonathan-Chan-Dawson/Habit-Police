from uuid import uuid4

from conftest import habit

BAD = habit("scrolling")
GOOD = habit("walking", kind="good", quote="walking")


def test_promoting_a_suspect_creates_the_character_and_first_mission(world):
    suspect = world.promoted(BAD)
    assert suspect["name"] == "Baron Von Scroll"
    assert suspect["title"] == "Scrolling"
    assert (suspect["kind"], suspect["status"], suspect["rank"]) == (
        "suspect",
        "investigating",
        None,
    )
    assert suspect["triggers"] == ["Phone in bed"]
    assert len(suspect["evidence"]) == 3
    assert [m["status"] for m in suspect["missions"]] == ["open"]  # the rest stay hidden
    assert [c["id"] for c in world.client.get("/jail").json()] == [suspect["id"]]
    assert world.client.get("/academy").json() == []
    assert world.client.get(f"/characters/{suspect['id']}").json() == suspect
    assert world.leads()[0]["status"] == "promoted"


def test_promoting_a_recruit(world):
    recruit = world.promoted(GOOD)
    assert (recruit["kind"], recruit["status"], recruit["rank"], recruit["streak"]) == (
        "recruit",
        "active",
        "recruit",
        1,
    )
    assert [m["text"] for m in recruit["missions"]] == ["Put your shoes by the door"]
    assert [c["id"] for c in world.client.get("/academy").json()] == [recruit["id"]]


def test_promoting_twice_returns_the_same_character(world):
    suspect = world.promoted(BAD)
    calls = len(world.model.calls)
    again = world.client.post(f"/leads/{suspect['lead_id']}/promote")
    assert again.json()["id"] == suspect["id"]
    assert len(world.model.calls) == calls


def test_a_lead_that_is_not_ready_cannot_be_promoted(world):
    world.report(BAD)
    assert world.client.post(f"/leads/{world.leads()[0]['id']}/promote").status_code == 409
    assert world.client.post(f"/leads/{uuid4()}/promote").status_code == 404


def test_failed_character_call_leaves_the_lead_ready(world):
    lead = world.report_days(3, BAD)[-1]["newly_ready_leads"][0]
    world.model.error = RuntimeError("provider is down")
    assert world.client.post(f"/leads/{lead['id']}/promote").status_code == 503
    assert world.leads()[0]["status"] == "ready"


def test_dismissed_lead_returns_only_after_three_new_days(world):
    lead = world.report_days(3, BAD)[-1]["newly_ready_leads"][0]
    dismissed = world.client.post(f"/leads/{lead['id']}/dismiss").json()
    assert dismissed["status"] == "dismissed"

    assert world.report(BAD)["newly_ready_leads"] == []  # same day as the dismissal
    world.next_day()
    results = world.report_days(3, BAD)
    assert [len(r["newly_ready_leads"]) for r in results] == [0, 0, 1]


def test_suspect_goes_from_contained_to_closed_to_jailbreak(world):
    suspect = world.promoted(BAD)
    events = {}
    for day in range(1, 8):
        world.next_day()
        for update in world.report()["character_updates"]:
            events[day] = update["event"]
    assert events == {3: "contained", 7: "closed"}

    world.next_day()
    update = world.report(BAD)["character_updates"][0]
    assert update["event"] == "jailbreak"
    assert update["character"]["clean_days"] == 0
    assert len(world.client.get(f"/characters/{suspect['id']}").json()["evidence"]) == 4


def test_only_days_with_an_unflagged_report_are_clean(world):
    world.promoted(BAD)
    world.next_day(10)
    world.report()
    world.report()
    world.next_day()
    world.report(safety=True)
    assert world.client.get("/jail").json()[0]["clean_days"] == 1


def test_recruit_rank_goes_up_with_the_streak_and_survives_a_missed_day(world):
    world.promoted(GOOD)
    ranks = {}
    for streak in range(2, 8):
        world.next_day()
        for update in world.report(GOOD)["character_updates"]:
            ranks[streak] = update["character"]["rank"]
    assert ranks == {3: "private", 5: "corporal", 7: "sergeant"}

    world.next_day(2)
    world.report(GOOD)
    recruit = world.client.get("/academy").json()[0]
    assert (recruit["streak"], recruit["rank"]) == (1, "sergeant")


def test_mission_result(world):
    mission = world.promoted(BAD)["missions"][0]
    url = f"/missions/{mission['id']}/result"
    assert world.client.post(url, json={"result": "great"}).status_code == 422
    done = world.client.post(url, json={"result": "partly"}).json()
    assert (done["status"], done["result"]) == ("done", "partly")
    assert world.client.post(url, json={"result": "partly"}).status_code == 200
    assert world.client.post(url, json={"result": "worked"}).status_code == 409


def test_users_cannot_reach_each_others_data(world, make_user):
    suspect = world.promoted(BAD)
    world.user_id = make_user()
    for path in ("/reports", "/leads", "/jail", "/academy"):
        assert world.client.get(path).json() == []
    lead, mission = suspect["lead_id"], suspect["missions"][0]["id"]
    assert world.client.get(f"/characters/{suspect['id']}").status_code == 404
    assert world.client.post(f"/leads/{lead}/promote").status_code == 404
    assert world.client.post(f"/leads/{lead}/dismiss").status_code == 404
    response = world.client.post(f"/missions/{mission}/result", json={"result": "worked"})
    assert response.status_code == 404
