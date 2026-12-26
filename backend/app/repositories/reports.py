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
    mood: int | None,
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
        select r.*, array(
            select distinct e.lead_id from evidence e
            join leads l on l.id = e.lead_id and l.user_id = r.user_id
            where e.report_id = r.id and r.counts_as_day and not r.safety_flag
        ) as evidence_leads
        from reports r where r.user_id = %s
        order by r.created_at desc, r.id limit %s offset %s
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
    conn: Connection, user_id: UUID, character_id: UUID, last_seen: date, today: date, previous: int
) -> int:
    """Called under the user lock immediately after saving a successful mission."""
    row = conn.execute(
        """
        select count(distinct finished_on) as days,
               count(*) filter (where finished_on = %s) as today_count
        from missions
        where user_id = %s and character_id = %s and result = 'worked' and finished_on > %s
        """,
        (today, user_id, character_id, last_seen),
    ).fetchone()
    # Pre-V3 totals can include report days. Keep earned credit until a new sighting,
    # adding at most one day even when two different missions succeed on the same date.
    return max(row["days"], previous + int(row["today_count"] == 1))
