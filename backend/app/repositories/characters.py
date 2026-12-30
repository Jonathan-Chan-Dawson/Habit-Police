from uuid import UUID

from psycopg import Connection


def insert(
    conn: Connection,
    user_id: UUID,
    lead: dict,
    *,
    name: str,
    description: str,
    triggers: list[str],
    portrait_key: str,
    manual: bool = False,
    check_in_label: str | None = None,
) -> dict:
    is_suspect = lead["kind"] == "bad"
    return conn.execute(
        """
        insert into characters
          (user_id, lead_id, kind, name, title, description, triggers, status, rank, streak,
           portrait_key, check_in_label)
        values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning *
        """,
        (
            user_id,
            lead["id"],
            "suspect" if is_suspect else "recruit",
            name,
            lead["label"],
            description,
            triggers,
            "investigating" if is_suspect else "active",
            None if is_suspect else "recruit",
            0 if is_suspect or manual else 1,
            portrait_key,
            check_in_label if is_suspect else None,
        ),
    ).fetchone()


def list_for_user(
    conn: Connection, user_id: UUID, kind: str | None = None, *, character_id: UUID | None = None
) -> list[dict]:
    """Adds what the AI and the rules need: the lead's habit_key and last_seen, and
    last_practice, which also counts missions that worked.
    """
    return conn.execute(
        """
        select c.*, l.habit_key, l.last_seen,
          case when c.kind = 'recruit' then (
            select count(*) from (
              select r.report_date from evidence e join reports r on r.id = e.report_id
              where e.lead_id = c.lead_id
              union
              select m.finished_on from missions m
              where m.character_id = c.id and m.result = 'worked' and m.finished_on is not null
            ) practice_dates
          ) else 0 end as practice_days,
          greatest(l.last_seen, (
            select max(m.finished_on) from missions m
            where m.character_id = c.id and m.result = 'worked'
          )) as last_practice
        from characters c join leads l on l.id = c.lead_id
        where c.user_id = %(user)s and (%(kind)s::text is null or c.kind = %(kind)s)
        and (%(character)s::uuid is null or c.id = %(character)s)
        order by c.created_at desc
        """,
        {"user": user_id, "kind": kind, "character": character_id},
    ).fetchall()


def get(conn: Connection, user_id: UUID, character_id: UUID) -> dict | None:
    # Raw character rows omit earned practice days and observation dates.
    return next(iter(list_for_user(conn, user_id, character_id=character_id)), None)


def get_by_lead(conn: Connection, user_id: UUID, lead_id: UUID) -> dict | None:
    return conn.execute(
        "select * from characters where lead_id = %s and user_id = %s", (lead_id, user_id)
    ).fetchone()


def update_progress(
    conn: Connection,
    character_id: UUID,
    *,
    status: str,
    rank: str | None,
    streak: int,
    clean_days: int,
) -> dict:
    return conn.execute(
        """
        update characters set status = %s, rank = %s, streak = %s, clean_days = %s
        where id = %s returning *
        """,
        (status, rank, streak, clean_days, character_id),
    ).fetchone()


def set_archived(
    conn: Connection, user_id: UUID, character_id: UUID, archived: bool
) -> dict | None:
    conn.execute(
        "update characters set archived = %s where user_id = %s and id = %s",
        (archived, user_id, character_id),
    )
    return get(conn, user_id, character_id)
