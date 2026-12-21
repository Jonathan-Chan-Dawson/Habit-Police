from datetime import date, datetime
from uuid import UUID

from psycopg import Connection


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
) -> dict:
    return conn.execute(
        """
        insert into reports (user_id, text, mood, response_type, ai_reply, report_date,
                             safety_flag, created_at)
        values (%s, %s, %s, %s, %s, %s, %s, coalesce(%s, clock_timestamp()))
        returning *
        """,
        (user_id, text, mood, response_type, ai_reply, report_date, safety_flag, created_at),
    ).fetchone()


def list_for_user(conn: Connection, user_id: UUID, limit: int, offset: int) -> list[dict]:
    return conn.execute(
        """
        select * from reports where user_id = %s
        order by created_at desc, id limit %s offset %s
        """,
        (user_id, limit, offset),
    ).fetchall()


def recent_for_ai(conn: Connection, user_id: UUID, limit: int = 7) -> list[dict]:
    return conn.execute(
        """
        select report_date, mood, text from reports
        where user_id = %s and not safety_flag
        order by created_at desc limit %s
        """,
        (user_id, limit),
    ).fetchall()


def count_clean_days(conn: Connection, user_id: UUID, since: datetime, last_seen: date) -> int:
    """Days with a report since the case opened, after the habit was last seen."""
    return conn.execute(
        """
        select count(distinct report_date) as days from reports
        where user_id = %s and not safety_flag and created_at > %s and report_date > %s
        """,
        (user_id, since, last_seen),
    ).fetchone()["days"]
