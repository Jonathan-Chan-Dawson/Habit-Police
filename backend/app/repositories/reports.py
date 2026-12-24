from datetime import date, datetime
from uuid import UUID

from psycopg import Connection
from psycopg.types.json import Jsonb
from pydantic_core import to_jsonable_python


def insert(
    conn: Connection,
    user_id: UUID,
    *,
    text: str,
    mood: int,
    response_type: str,
    ai_reply: str,
    report_date: date,
    safety_flag: bool = False,
    created_at: datetime | None = None,
    idempotency_key: str | None = None,
    counts_as_day: bool = True,
) -> dict:
    return conn.execute(
        """
        insert into reports (user_id, text, mood, response_type, ai_reply, report_date,
                             safety_flag, created_at, idempotency_key, counts_as_day)
        values (%s, %s, %s, %s, %s, %s, %s, coalesce(%s, clock_timestamp()), %s, %s)
        returning *
        """,
        (
            user_id,
            text,
            mood,
            response_type,
            ai_reply,
            report_date,
            safety_flag,
            created_at,
            idempotency_key,
            counts_as_day,
        ),
    ).fetchone()


def get(conn: Connection, user_id: UUID, report_id: UUID) -> dict | None:
    return conn.execute(
        "select * from reports where id = %s and user_id = %s", (report_id, user_id)
    ).fetchone()


def get_by_idempotency_key(conn: Connection, user_id: UUID, key: str) -> dict | None:
    return conn.execute(
        "select * from reports where user_id = %s and idempotency_key = %s", (user_id, key)
    ).fetchone()


def count(
    conn: Connection, report_id: UUID, *, response_type: str, ai_reply: str, safety_flag: bool
) -> dict:
    """Turn a message that was read as a question into a normal report."""
    return conn.execute(
        """
        update reports
        set counts_as_day = true, response_type = %s, ai_reply = %s, safety_flag = %s
        where id = %s returning *
        """,
        (response_type, ai_reply, safety_flag, report_id),
    ).fetchone()


def save_result(conn: Connection, report_id: UUID, result: dict) -> None:
    """Keep the full POST /reports answer, so a retry with the same key can replay it."""
    conn.execute(
        "update reports set result = %s where id = %s",
        (Jsonb(to_jsonable_python(result)), report_id),
    )


def list_for_user(conn: Connection, user_id: UUID, limit: int, offset: int) -> list[dict]:
    return conn.execute(
        """
        select * from reports where user_id = %s
        order by created_at desc, id limit %s offset %s
        """,
        (user_id, limit, offset),
    ).fetchall()


def recent_for_ai(
    conn: Connection, user_id: UUID, limit: int = 7, exclude: UUID | None = None
) -> list[dict]:
    return conn.execute(
        """
        select report_date, mood, text from reports
        where user_id = %s and not safety_flag and id is distinct from %s
        order by created_at desc limit %s
        """,
        (user_id, exclude, limit),
    ).fetchall()


def count_clean_days(
    conn: Connection, user_id: UUID, character_id: UUID, since: datetime, last_seen: date
) -> int:
    """Days with a report or a mission that worked since the case opened, after the habit was
    last seen. A day with both still counts once.
    """
    return conn.execute(
        """
        select count(*) as days from (
          select report_date from reports
          where user_id = %(user)s and not safety_flag and counts_as_day
            and created_at > %(since)s and report_date > %(last_seen)s
          union
          select finished_on from missions
          where character_id = %(character)s and result = 'worked' and finished_on > %(last_seen)s
        ) clean
        """,
        {"user": user_id, "character": character_id, "since": since, "last_seen": last_seen},
    ).fetchone()["days"]
