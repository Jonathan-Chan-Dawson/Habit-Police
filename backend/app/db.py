from collections.abc import Iterator
from contextlib import contextmanager
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

_pool: ConnectionPool | None = None


def open_pool(database_url: str) -> None:
    global _pool
    _pool = ConnectionPool(
        database_url,
        min_size=1,
        max_size=10,
        timeout=10,
        # Supabase's transaction pooler does not support prepared statements.
        kwargs={"row_factory": dict_row, "prepare_threshold": None},
        open=True,
    )


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


@contextmanager
def transaction() -> Iterator[psycopg.Connection]:
    """Commit on success, roll back on any exception.

    The backend connects as the table owner, which bypasses row level security, so every
    query must filter by user_id itself.
    """
    if _pool is None:
        raise RuntimeError("Database pool is not open")
    with _pool.connection() as conn:
        yield conn


def lock_user(conn: psycopg.Connection, user_id: UUID) -> None:
    """Run one user's writes one at a time, so double taps cannot count evidence twice."""
    conn.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (str(user_id),))
