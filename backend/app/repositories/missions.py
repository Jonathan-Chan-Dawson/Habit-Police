from datetime import date
from uuid import UUID

from psycopg import Connection


def insert(
    conn: Connection,
    user_id: UUID,
    character_id: UUID,
    text: str,
    minutes: int,
    status: str = "open",
) -> dict:
    return conn.execute(
        """
        insert into missions (user_id, character_id, text, minutes, status)
        values (%s, %s, %s, %s, %s) returning *
        """,
        (user_id, character_id, text, minutes, status),
    ).fetchone()


def list_for_character(conn: Connection, character_id: UUID) -> list[dict]:
    """Queued missions stay hidden until it is their turn."""
    return conn.execute(
        """
        select * from missions where character_id = %s and status <> 'queued'
        order by created_at
        """,
        (character_id,),
    ).fetchall()


def list_for_user(conn: Connection, user_id: UUID, status: str | None = None) -> list[dict]:
    return conn.execute(
        """
        select * from missions
        where user_id = %(user)s and status <> 'queued'
          and (%(status)s::text is null or status = %(status)s)
        order by created_at desc, id
        """,
        {"user": user_id, "status": status},
    ).fetchall()


def get(conn: Connection, user_id: UUID, mission_id: UUID) -> dict | None:
    return conn.execute(
        "select * from missions where id = %s and user_id = %s and status <> 'queued'",
        (mission_id, user_id),
    ).fetchone()


def requeue(conn: Connection, mission_id: UUID) -> None:
    conn.execute("update missions set status = 'queued' where id = %s", (mission_id,))


def get_for_update(conn: Connection, user_id: UUID, mission_id: UUID) -> dict | None:
    return conn.execute(
        """
        select * from missions where id = %s and user_id = %s and status <> 'queued' for update
        """,
        (mission_id, user_id),
    ).fetchone()


def get_open(conn: Connection, character_id: UUID) -> dict | None:
    return conn.execute(
        "select * from missions where character_id = %s and status = 'open'", (character_id,)
    ).fetchone()


def start(conn: Connection, mission_id: UUID) -> dict:
    """Starting again keeps the first start, so a retry does not restart the timer."""
    return conn.execute(
        """
        update missions set started_at = coalesce(started_at, clock_timestamp())
        where id = %s returning *
        """,
        (mission_id,),
    ).fetchone()


def finish(conn: Connection, mission_id: UUID, result: str, day: date) -> dict:
    return conn.execute(
        """
        update missions set status = 'done', result = %s, finished_on = %s
        where id = %s returning *
        """,
        (result, day, mission_id),
    ).fetchone()


def open_next(conn: Connection, user_id: UUID, character_id: UUID) -> dict | None:
    """Open the next mission of the plan. After the last one, repeat what helped.

    A repeat is the mission done longest ago, preferring ones that did not fail last time.
    """
    queued = conn.execute(
        """
        update missions set status = 'open', created_at = clock_timestamp()
        where id = (
          select id from missions where character_id = %s and status = 'queued'
          order by created_at limit 1
        ) returning *
        """,
        (character_id,),
    ).fetchone()
    if queued:
        return queued
    past = conn.execute(
        """
        select text, minutes from (
          select distinct on (text) text, minutes, result, created_at from missions
          where character_id = %s and status = 'done' order by text, created_at desc
        ) latest
        order by result = 'didnt', created_at limit 1
        """,
        (character_id,),
    ).fetchone()
    return past and insert(conn, user_id, character_id, past["text"], past["minutes"])
