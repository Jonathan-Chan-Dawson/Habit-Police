"""The single-container app: website at /, API under /api."""

import pytest
from fastapi.testclient import TestClient

from app.web import create_app


@pytest.fixture
def site(tmp_path):
    for name in ("index", "jail", "academy", "+not-found"):
        (tmp_path / f"{name}.html").write_text(f"<p>{name} page</p>")
    bundle = tmp_path / "_expo" / "static"
    bundle.mkdir(parents=True)
    (bundle / "entry-abc.js").write_text("1")
    # Not a context manager, so startup never opens the real database.
    return TestClient(create_app(tmp_path))


@pytest.mark.parametrize(
    ("path", "page"), [("/", "index"), ("/jail", "jail"), ("/academy?x=1", "academy")]
)
def test_pages_open_directly(site, path, page):
    response = site.get(path)
    assert response.status_code == 200
    assert f"{page} page" in response.text
    assert response.headers["cache-control"] == "no-cache"


def test_unknown_page_shows_the_site_error_page(site):
    response = site.get("/nope")
    assert response.status_code == 404
    assert "+not-found page" in response.text


def test_only_bundles_are_cached_for_long(site):
    assert "immutable" in site.get("/_expo/static/entry-abc.js").headers["cache-control"]
    assert site.get("/_expo/static/gone.js").headers["cache-control"] == "no-cache"


def test_files_outside_the_site_stay_private(site, tmp_path):
    (tmp_path.parent / "secret.html").write_text("secret")
    for path in ("/..%2fsecret.html", "/..%2fsecret", "/%2e%2e/secret"):
        response = site.get(path)
        assert response.status_code == 404
        assert "secret" not in response.text


def test_api_lives_under_its_prefix(site):
    assert site.get("/api/health").json() == {"status": "ok"}
    assert site.get("/api/nope").json() == {"detail": "Not Found"}
    assert site.get("/health").status_code == 404


def test_api_still_requires_a_login(site, monkeypatch):
    from app.config import Settings, get_settings
    from app.main import app as api

    settings = Settings(_env_file=None, dev_mode=False)
    monkeypatch.setitem(api.dependency_overrides, get_settings, lambda: settings)
    assert site.get("/api/jail").status_code == 401


def test_api_reaches_the_database(world, site):
    assert site.get("/api/jail").json() == []


def test_visitor_ai_is_available(site):
    # 401 comes from the visitor route itself: it needs the visitor's own key.
    assert site.post("/api/analyze", json={"text": "hi"}).status_code == 401
    headers = {"Authorization": "Bearer personal-key"}
    assert site.post("/api/analyze", json={}, headers=headers).status_code == 422
