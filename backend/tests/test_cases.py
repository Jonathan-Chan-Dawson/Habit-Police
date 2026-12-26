from uuid import uuid4

from conftest import habit

from app.db import transaction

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
    mission = suspect["missions"][0]
    events = {}
    for day in range(1, 8):
        world.next_day()
        done = world.finish(mission)
        mission = done["next_mission"]
        for update in done["character_updates"]:
            events[day] = update["event"]
    assert events == {3: "contained", 7: "closed"}

    world.next_day()
    update = world.report(BAD)["character_updates"][0]
    assert update["event"] == "jailbreak"
    assert update["character"]["clean_days"] == 0
    assert len(world.client.get(f"/characters/{suspect['id']}").json()["evidence"]) == 4


def test_unrelated_reports_do_not_count_as_clean_days(world):
    world.promoted(BAD)
    world.next_day(10)
    world.report_days(7, GOOD)
    world.report()
    world.next_day()
    world.report(safety=True)
    assert world.client.get("/jail").json()[0]["clean_days"] == 0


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
    assert world.client.post(f"/characters/{suspect['id']}/archive").status_code == 404
    assert world.client.post(f"/leads/{lead}/confirm").status_code == 404
    assert world.client.post(f"/leads/{lead}/promote").status_code == 404
    assert world.client.post(f"/leads/{lead}/dismiss").status_code == 404
    response = world.client.post(f"/missions/{mission}/result", json={"result": "worked"})
    assert response.status_code == 404


def test_mixed_report_reopens_only_the_matching_case_and_recovery_keeps_history(world):
    suspect = world.promoted(BAD)
    mission = suspect["missions"][0]
    for _ in range(3):
        world.next_day()
        mission = world.finish(mission)["next_mission"]
    world.next_day()
    result = world.report(BAD, GOOD)
    assert len(result["habits_found"]) == 2
    assert [update["event"] for update in result["character_updates"]] == ["jailbreak"]
    world.report(GOOD)
    assert world.client.get("/jail").json()[0]["clean_days"] == 0
    for _ in range(3):
        world.next_day()
        mission = world.finish(mission)["next_mission"]
    assert world.client.get("/jail").json()[0]["status"] == "contained"
    timeline = world.client.get("/events").json()
    assert [e["event"] for e in timeline if e["event"] != "mission_done"] == [
        "contained",
        "jailbreak",
        "contained",
        "opened",
    ]


def approve(world, people, key, text="Put the phone away", start=True):
    return world.client.post(
        "/missions",
        json={
            "text": text,
            "minutes": 0,
            "plan": {"people": people, "steps": ["Move phone"]},
            "start": start,
        },
        headers={"Idempotency-Key": key},
    )


def test_approved_plan_recovery_and_queue(world):
    suspect = world.promoted(BAD)
    cid = suspect["id"]
    original = suspect["missions"][0]
    assert approve(world, [cid, str(uuid4())], "bad").status_code == 404
    assert approve(world, [cid, cid], "bad").status_code == 422
    for day in range(3):
        world.next_day()
        plan = approve(world, [cid], str(day)).json()
        assert approve(world, [cid], str(day)).json() == plan
        assert approve(world, [cid], str(day), "Other").status_code == 409
        assert world.finish(plan)["next_mission"] is None
        world.finish(plan)
        world.finish(approve(world, [cid], "extra" + str(day)).json())
    assert world.client.get("/jail").json()[0]["status"] == "contained"
    assert world.client.get("/missions?status=open").json() == [original]
    world.next_day()
    assert world.report(BAD)["character_updates"][0]["event"] == "jailbreak"
    for day in range(3):
        world.next_day()
        world.finish(approve(world, [cid], "recover" + str(day)).json())
    assert world.client.get("/jail").json()[0]["status"] == "contained"
    assert world.finish(original)["next_mission"]["plan"] is None


def test_approved_plan_controls_and_primary_credit(world):
    suspect = world.promoted(BAD)
    recruit = world.promoted(GOOD)
    ids = [recruit["id"], suspect["id"]]
    for day in range(2):
        world.next_day()
        plan = approve(world, ids, str(day)).json()
        path = "/missions/" + plan["id"]
        assert world.client.post(path + "/control/pause").json()["paused_at"]
        assert world.client.post(path + "/result", json={"result": "worked"}).status_code == 409
        assert world.client.post(path + "/control/resume").json()["paused_at"] is None
        world.finish(plan)
    assert world.client.get("/academy").json()[0]["rank"] == "private"
    assert world.client.get("/jail").json()[0]["clean_days"] == 0
    personal = approve(world, [], "personal").json()
    assert world.finish(personal)["character_updates"] == []
    cancelled = approve(world, ids, "cancel", start=False).json()
    path = "/missions/" + cancelled["id"]
    assert world.client.post(path + "/control/cancel").json()["cancelled"]
    assert world.client.post(path + "/result", json={"result": "worked"}).status_code == 409


def test_manual_roster_has_no_made_up_progress(world):
    for kind, portrait in [("suspect", "later"), ("recruit", "focus")]:
        body = {"kind": kind, "habit": "Walking", "portrait_key": portrait, "name": "Scout"}
        client = world.client
        assert client.post("/characters/suggest", json=body).status_code == 200
        assert not client.get("/academy" if kind == "recruit" else "/jail").json()
        c = client.post("/characters", json=body).json()
        assert c["name"] == "Scout" and c["portrait_key"] == portrait
        assert not c["evidence"] and not c["missions"] and not c["streak"] and not c["clean_days"]
        assert client.post("/characters", json=body).json()["id"] == c["id"]
    assert len(world.leads()) == 2
    assert all(
        candidate["last_seen"] is None and not candidate["evidence_count"]
        for candidate in world.leads()
    )
    world.report(GOOD)
    assert world.client.get("/academy").json()[0]["streak"] == 1
    assert world.client.get("/jail").json()[0]["clean_days"] == 0
    assert (
        world.client.post("/characters", json={**body, "portrait_key": "later"}).status_code == 422
    )


def test_manual_case_preserves_matching_lead(world):
    world.report(BAD)
    lead = world.leads()[0]
    c = world.client.post("/characters", json={"kind": "suspect", "habit": "Scrolling"}).json()
    assert c["lead_id"] == lead["id"] and len(c["evidence"]) == 1
    assert (
        world.client.post("/characters", json={"kind": "suspect", "habit": "  "}).status_code == 422
    )


def test_archive_only_changes_roster_visibility(world):
    suspect = world.promoted(BAD)
    path = f"/characters/{suspect['id']}"
    for action in ("archive", "archive", "restore"):
        archived = action == "archive"
        assert world.client.post(f"{path}/{action}").json()["archived"] == archived
        assert world.client.get("/jail").json()[0]["archived"] == archived
        assert world.client.get(path).json() == {**suspect, "archived": archived}


def test_skip_rating_does_not_grant_progress(world, make_user):
    suspect = world.promoted(BAD)
    world.next_day()
    plan = approve(world, [suspect["id"]], "unrated").json()
    path = f"/missions/{plan['id']}/control/skip"
    first = world.client.post(path).json()
    assert first["finished_on"]
    assert first["status"] == "done" and not first["cancelled"] and first["result"] is None
    assert world.client.post(path).json() == first
    assert world.client.get("/jail").json()[0]["clean_days"] == 0

    events = [e for e in world.client.get("/events").json() if e["event"] == "mission_done"]
    assert len(events) == 1
    assert events[0]["mission_id"] == plan["id"] and events[0]["result"] is None
    assert events[0]["character_id"] == suspect["id"]
    world.user_id = make_user()
    assert world.client.post(path).status_code == 404
    assert world.client.get("/events").json() == []
    assert approve(world, [suspect["id"]], "foreign").status_code == 404


def test_existing_credit_survives_until_a_confirmed_recurrence(world):
    cid = world.promoted(BAD)["id"]
    with transaction() as conn:
        conn.execute("update characters set clean_days = 2 where id = %s", (cid,))
    world.next_day()
    world.finish(approve(world, [cid], "first").json())
    world.finish(approve(world, [cid], "same-day").json())
    row = world.client.get("/jail").json()[0]
    assert (row["clean_days"], row["status"]) == (3, "contained")
    world.next_day()
    world.report(BAD)
    assert world.client.get("/jail").json()[0]["clean_days"] == 0


def test_academy_quick_practice_and_missions_share_daily_credit(world):
    recruit = world.promoted(GOOD)
    path = "/reports/practice/" + recruit["id"]
    assert world.client.post(path).status_code == 409
    world.next_day()
    assert world.client.post(path).status_code == 200
    assert world.client.post(path).status_code == 409
    world.finish(recruit["missions"][0])
    row = world.client.get("/academy").json()[0]
    assert row["practice_days"] == 4
    assert row["streak"] == 2


def test_manual_incident_is_scoped_and_once_per_day(world, make_user):
    suspect = world.promoted(BAD)
    path = "/reports/incident/" + suspect["id"]
    world.next_day()
    assert world.client.post(path).status_code == 200
    assert world.client.post(path).status_code == 409
    assert world.client.post("/reports/practice/" + suspect["id"]).status_code == 404
    assert world.client.get("/jail").json()[0]["clean_days"] == 0
    world.user_id = make_user()
    assert world.client.post(path).status_code == 404


def test_training_can_earn_credit_without_logging_actual_habit(world):
    recruit = world.promoted(GOOD)
    world.next_day()
    world.finish(recruit["missions"][0])
    row = world.client.get("/academy").json()[0]
    assert row["last_practice"] != row["last_seen"]
    assert world.client.post("/reports/practice/" + recruit["id"]).status_code == 200
    after = world.client.get("/academy").json()[0]
    assert after["last_practice"] == after["last_seen"]
    assert after["practice_days"] == row["practice_days"]
    assert after["streak"] == row["streak"]


def test_checkin_replay_after_midnight_never_credits_tomorrow(world, make_user):
    for observation, kind in [(GOOD, "practice"), (BAD, "incident")]:
        member = world.promoted(observation)
        path = f"/reports/{kind}/{member['id']}"
        headers = {"Idempotency-Key": "interrupted-save"}
        world.next_day()
        first = world.client.post(path, headers=headers)
        assert first.status_code == 200
        assert world.client.post(path).status_code == 409
        world.next_day()
        assert world.client.post(path, headers=headers).json() == first.json()
        assert world.client.post(path).status_code == 200
        world.user_id = make_user()
        assert world.client.post(path, headers=headers).status_code == 404
