from conftest import habit

from scripts.seed import seed


def test_one_live_report_after_the_seed_finds_a_suspect_and_a_recruit(world, conn):
    for _ in range(2):  # running it again starts over
        seed(conn, world.user_id, 3, world.now)
    assert len(world.client.get("/reports").json()) == 5
    assert [lead["distinct_days"] for lead in world.leads()] == [2, 2]
    assert world.leads(status="ready") == []

    result = world.report(
        habit("late_night_scrolling"), habit("morning_walk", kind="good", quote="walking")
    )
    assert [lead["announcement"] for lead in result["newly_ready_leads"]] == [
        "Suspect found!",
        "Recruit found!",
    ]
