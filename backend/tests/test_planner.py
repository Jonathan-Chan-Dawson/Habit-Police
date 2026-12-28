def test_planner_isolation_and_concurrent_save(world, make_user):
    client = world.client
    initial = {"snapshot": None, "revision": 0}
    assert client.get("/planner").json() == initial
    data = {"routines": {}, "journal": {"entries": {}}}
    write = {"snapshot": data, "revision": 0}
    assert client.post("/planner", json=write).json() == {"revision": 1}
    assert client.post("/planner", json=write).status_code == 409
    assert client.get("/planner").json() == dict(write, revision=1)
    assert client.post("/planner", json=dict(write, revision=1)).json() == {"revision": 2}
    owner = world.user_id
    world.user_id = make_user()
    assert client.get("/planner").json() == initial
    assert client.post("/planner", json=dict(write, user_id=str(owner))).status_code == 422
    assert client.post("/planner", json=dict(write, snapshot={})).status_code == 422
    assert client.post("/planner", json=write).status_code == 200
    world.user_id = owner
    assert client.get("/planner").json()["revision"] == 2
