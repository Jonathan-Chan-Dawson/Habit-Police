"""Apply the migrations to a LOCAL plain Postgres. Hosted Supabase: see README.md."""

from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict

from app.config import get_settings

SUPABASE_DIR = Path(__file__).resolve().parent.parent / "supabase"


def ensure_user(conn: psycopg.Connection, user_id, email: str) -> None:
    conn.execute(
        "insert into auth.users (id, email) values (%s, %s) on conflict (id) do nothing",
        (user_id, email),
    )


def migrate(database_url: str) -> list[str]:
    host = conninfo_to_dict(database_url).get("host")
    if host not in ("localhost", "127.0.0.1"):
        raise SystemExit(f"Refusing to run: {host!r} is not local. See README.md for Supabase.")
    applied = []
    with psycopg.connect(database_url) as conn:
        conn.execute((SUPABASE_DIR / "local" / "auth_shim.sql").read_text("utf-8"))
        conn.execute("create schema if not exists local_dev")
        conn.execute("create table if not exists local_dev.migrations (name text primary key)")
        done = {row[0] for row in conn.execute("select name from local_dev.migrations")}
        for path in sorted((SUPABASE_DIR / "migrations").glob("*.sql")):
            if path.name not in done:
                conn.execute(path.read_text("utf-8"))
                conn.execute("insert into local_dev.migrations values (%s)", (path.name,))
                applied.append(path.name)
    return applied


if __name__ == "__main__":
    settings = get_settings()
    names = migrate(settings.database_url)
    with psycopg.connect(settings.database_url) as connection:
        ensure_user(connection, settings.dev_user_id, "dev@habit-police.local")
    print("Applied:", ", ".join(names) if names else "nothing new")
