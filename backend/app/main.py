from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg_pool import PoolTimeout

from app import db
from app.ai.client import AIBusy, AIUnavailable
from app.config import get_settings
from app.routers import ask, cases, chat, planner, reports, stats


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.open_pool(get_settings().database_url)
    yield
    db.close_pool()


app = FastAPI(title="Habit Police API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(reports.router)
app.include_router(cases.router)
app.include_router(ask.router)
app.include_router(chat.router)
app.include_router(planner.router)
app.include_router(stats.router)


@app.exception_handler(AIUnavailable)
def ai_unavailable(_: Request, __: AIUnavailable) -> JSONResponse:
    return JSONResponse(
        {"detail": "The AI is unavailable right now. Nothing was saved, please try again."}, 503
    )


@app.exception_handler(AIBusy)
def ai_busy(_: Request, __: AIBusy) -> JSONResponse:
    return JSONResponse(
        {"detail": "The AI is busy right now. Nothing was saved, try again in a minute."}, 429
    )


@app.exception_handler(PoolTimeout)
def database_unavailable(_: Request, __: PoolTimeout) -> JSONResponse:
    return JSONResponse({"detail": "The database is unavailable right now."}, 503)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
