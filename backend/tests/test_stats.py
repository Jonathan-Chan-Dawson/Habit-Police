from conftest import habit

BAD = habit("scrolling")
GOOD = habit("walking", kind="good", quote="walking")


def test_stats_for_new_user_are_all_zeros(world):
    res = world.client.get("/stats")
    assert res.status_code == 200
    body = res.json()
    assert body["total_reports"] == 0
    assert body["avg_mood_last_7_days"] is None
    assert body["containment_rate"] is None
    assert body["mission_success_rate"] is None


def test_stats_reflect_reports_characters_and_missions(world):
    suspect = world.promoted(BAD)
    recruit = world.promoted(GOOD)
    world.finish(suspect["missions"][0], "worked")
    world.finish(recruit["missions"][0], "didnt")

    res = world.client.get("/stats")
    assert res.status_code == 200
    body = res.json()
    assert body["total_reports"] == 6
    assert body["suspects_total"] == 1
    assert body["recruits_total"] == 1
    assert body["missions_done"] == 2
    assert body["missions_worked"] == 1
    assert body["missions_didnt"] == 1
    assert body["mission_success_rate"] == 0.5


def test_questions_cancellations_and_skips_are_not_negative_feedback(world):
    world.report(text="How do I begin?", is_report=False)
    for action in ("skip", "cancel"):
        plan = world.client.post(
            "/missions",
            json={"text": action, "minutes": 0, "plan": {}, "start": True},
            headers={"Idempotency-Key": action},
        ).json()
        assert world.client.post(f"/missions/{plan['id']}/control/{action}").status_code == 200
    body = world.client.get("/stats").json()
    assert body["total_reports"] == 0
    assert body["missions_done"] == 1
    assert body["mission_success_rate"] is None
