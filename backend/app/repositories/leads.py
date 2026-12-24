from datetime import date, datetime
from uuid import UUID

from psycopg import Connection


def list_for_user(conn: Connection, user_id: UUID, status: str | None = None) -> list[dict]:
    return conn.execute(
        """
        select * from leads
        where user_id = %(user)s and (%(status)s::text is null or status = %(status)s)
        order by last_seen desc, label
        """,
        {"user": user_id, "status": status},
    ).fetchall()


def get(conn: Connection, user_id: UUID, lead_id: UUID) -> dict | None:
    return conn.execute(
        "select * from leads where id = %s and user_id = %s", (lead_id, user_id)
    ).fetchone()


def insert(
    conn: Connection, user_id: UUID, *, habit_key: str, label: str, kind: str, day: date | None
) -> dict:
    return conn.execute(
        """
        insert into leads (user_id, habit_key, label, kind, first_seen, last_seen)
        values (%s, %s, %s, %s, %s, %s) returning *
        """,
        (user_id, habit_key, label, kind, day, day),
    ).fetchone()


def add_evidence(
    conn: Connection,
    lead_id: UUID,
    report_id: UUID,
    quote: str,
    created_at: datetime | None = None,
) -> None:
    conn.execute(
        """
        insert into evidence (lead_id, report_id, quote, created_at)
        values (%s, %s, %s, coalesce(%s, clock_timestamp()))
        """,
        (lead_id, report_id, quote, created_at),
    )


def list_evidence(conn: Connection, lead_id: UUID) -> list[dict]:
    return conn.execute(
        """
        select e.*, r.report_date from evidence e join reports r on r.id = e.report_id
        where e.lead_id = %s order by r.report_date, e.created_at
        """,
        (lead_id,),
    ).fetchall()


def refresh_counts(conn: Connection, lead_id: UUID) -> dict:
    """Recalculate the totals from the evidence itself, so they cannot drift."""
    return conn.execute(
        """
        update leads l
        set evidence_count = s.total, distinct_days = s.days,
            first_seen = s.first_day, last_seen = s.last_day
        from (
          select count(*) as total, count(distinct r.report_date) as days,
                 min(r.report_date) as first_day, max(r.report_date) as last_day
          from evidence e join reports r on r.id = e.report_id
          where e.lead_id = %(id)s
        ) s
        where l.id = %(id)s returning l.*
        """,
        {"id": lead_id},
    ).fetchone()


def set_status(conn: Connection, lead_id: UUID, status: str) -> dict:
    return conn.execute(
        """
        update leads
        set status = %(status)s,
            dismissed_at = case when %(status)s = 'dismissed' then clock_timestamp()
                                else dismissed_at end
        where id = %(id)s returning *
        """,
        {"status": status, "id": lead_id},
    ).fetchone()
