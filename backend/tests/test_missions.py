"""Missions: the plan, the timer, and what results do to a case."""

import json
from uuid import uuid4

from conftest import habit

BAD = habit("scrolling")
GOOD = habit("walking", kind="good", quote="walking")


def test_the_plan_continues_and_then_repeats_what_helped(world):
    mission = world.promoted(BAD)["missions"][0]
    seen = []
    for result in ("partly", "didnt", "worked", "worked"):
        seen.append(mission["text"])
        mission = world.finish(mission, result)["next_mission"]
    seen.append(mission["text"])
    assert seen == [
        "Charge your phone in the hall",
        "Read a page",
        "Set an alarm",
        "Charge your phone in the hall",  # the plan is over, "Read a page" did not help
        "Set an alarm",
    ]
    assert len(world.client.get("/missions", params={"status": "open"}).json()) == 1


def test_the_timer_starts_once(world):
    mission = world.promoted(BAD)["missions"][0]
    assert (mission["minutes"], mission["started_at"]) == (5, None)
    url = f"/missions/{mission['id']}/start"
    first = world.client.post(url).json()
    assert first["started_at"]
    assert world.client.post(url).json() == first
    world.finish(mission)
    assert world.client.post(url).status_code == 409
    assert world.client.post(f"/missions/{uuid4()}/start").status_code == 404


def test_missions_that_work_contain_a_suspect_once_per_day(world):
    mission = world.promoted(BAD)["missions"][0]
    done = world.finish(mission)  # the habit was seen today, so today is not clean
    assert done["character_updates"] == []
    assert world.client.get("/jail").json()[0]["clean_days"] == 0

    events = []
    for _ in range(3):
        world.next_day()
        for _ in range(2):  # a second mission on the same day adds nothing
            done = world.finish(done["next_mission"])
            events.append([u["event"] for u in done["character_updates"]])
        world.report()  # nor does a clean report
    assert events == [[], [], [], [], ["contained"], []]
    assert world.client.get("/jail").json()[0]["clean_days"] == 3


def test_missions_that_did_not_work_change_nothing(world):
    mission = world.promoted(BAD)["missions"][0]
    for result in ("partly", "didnt"):
        world.next_day()
        mission = world.finish(mission, result)["next_mission"]
    assert world.client.get("/jail").json()[0]["clean_days"] == 0


def test_a_mission_counts_as_practice_for_a_recruit(world):
    mission = world.promoted(GOOD)["missions"][0]
    world.next_day()
    mission = world.finish(mission)["next_mission"]
    world.report(GOOD)  # same day: the streak must not count twice
    assert world.client.get("/academy").json()[0]["streak"] == 2
    world.next_day()
    update = world.finish(mission)["character_updates"][0]
    assert (update["event"], update["character"]["rank"]) == ("rank_up", "private")
    world.next_day()
    world.report(GOOD)
    assert world.client.get("/academy").json()[0]["streak"] == 4


def test_a_result_uses_the_users_day_and_can_be_repeated(world):
    mission = world.promoted(BAD)["missions"][0]
    world.now = world.now.replace(hour=20)
    url = f"/missions/{mission['id']}/result"
    body = {"result": "worked", "timezone": "Asia/Karachi"}  # already tomorrow there
    first = world.client.post(url, json=body).json()
    assert world.client.get("/jail").json()[0]["clean_days"] == 1
    again = world.client.post(url, json=body).json()
    assert again["next_mission"] == first["next_mission"]
    assert world.client.post(url, json={**body, "timezone": "Mars/Base"}).status_code == 422


def test_a_report_can_finish_an_open_mission(world):
    mission = world.promoted(BAD)["missions"][0]
    world.next_day()
    result = world.report(
        missions=[(mission["id"], "worked"), (mission["id"], "didnt"), (str(uuid4()), "worked")],
        response_type="mission_update",
    )
    payload = json.loads(world.model.calls[-1][1][1].content)
    assert [m["id"] for m in payload["open_missions"]] == [mission["id"]]
    assert result["response_type"] == "mission_update"
    assert [(m["id"], m["result"]) for m in result["missions_done"]] == [(mission["id"], "worked")]
    timeline = world.client.get("/events").json()
    assert (timeline[0]["event"], timeline[0]["report_id"]) == ("mission_done", result["report_id"])


def test_a_flagged_report_never_finishes_a_mission(world):
    mission = world.promoted(BAD)["missions"][0]
    result = world.report(missions=[(mission["id"], "worked")], safety=True)
    assert result["missions_done"] == []
    assert world.client.get("/missions").json()[0]["status"] == "open"


def test_users_cannot_start_each_others_missions(world, make_user):
    mission = world.promoted(BAD)["missions"][0]
    world.user_id = make_user()
    assert world.client.post(f"/missions/{mission['id']}/start").status_code == 404


def test_assigned_timer_can_pause_without_abandoning_the_case(world):
    mission = world.promoted(BAD)["missions"][0]
    url = f"/missions/{mission['id']}"
    assert world.client.post(url + "/control/pause").status_code == 409
    world.client.post(url + "/start")
    assert world.client.post(url + "/control/pause").json()["paused_at"]
    assert world.client.post(url + "/control/resume").json()["paused_at"] is None
    assert world.client.post(url + "/control/cancel").status_code == 409
    assert world.finish(mission)["next_mission"]
