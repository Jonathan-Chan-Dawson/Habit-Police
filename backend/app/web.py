"""The whole app in one process, for the Docker image: the API under /api, the website at /.

The website and the API both use /jail and /academy, so the API needs its own prefix here.
Local development and tests keep using app.main, where the API has no prefix.
"""

import sys
from pathlib import Path

from fastapi import FastAPI
from starlette.staticfiles import StaticFiles
from starlette.types import Scope

from app.main import app as api
from app.main import lifespan

ROOT = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT))
from api.analyze import app as visitor  # noqa: E402


class Site(StaticFiles):
    """Expo exports /jail as jail.html and its error page as +not-found.html."""

    def lookup_path(self, path: str):
        full_path, stat = super().lookup_path(path)
        if stat is None:
            page = "+not-found.html" if path == "404.html" else f"{path}.html"
            return super().lookup_path(page)
        return full_path, stat

    async def get_response(self, path: str, scope: Scope):
        response = await super().get_response(path, scope)
        # Bundle names contain a hash. Everything else must be checked again after a deploy.
        hashed = response.status_code < 400 and scope["path"].startswith("/_expo/static/")
        response.headers["Cache-Control"] = (
            "public, max-age=31536000, immutable" if hashed else "no-cache"
        )
        return response


def create_app(dist: Path) -> FastAPI:
    # Mounted apps do not run their own startup, so the API's database pool is opened here.
    web = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    web.include_router(visitor.router)  # POST /api/analyze, before the mount takes all of /api
    web.mount("/api", api)
    web.mount("/", Site(directory=dist, html=True))
    return web


def __getattr__(name: str) -> FastAPI:
    # Built on first use, so the tests can import this file without a website build.
    if name == "app":
        return create_app(ROOT / "frontend" / "dist")
    raise AttributeError(name)
