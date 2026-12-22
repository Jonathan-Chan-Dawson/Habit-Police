from uuid import UUID

from psycopg import Connection


def insert(
    conn: Connection,
    user_id: UUID,
    character_id: UUID,
    event: str,
    *,
    report_id: UUID | None = None,
    mission_id: UUID | None = None,
    result: str | None = None,
) -> None:
    conn.execute(
        """
        insert into case_events (user_id, character_id, event, report_id, mission_id, result)
        values (%s, %s, %s, %s, %s, %s)
        """,
        (user_id, character_id, event, report_id, mission_id, result),
    )


def list_for_user(conn: Connection, user_id: UUID, limit: int, offset: int) -> list[dict]:
    return conn.execute(
        """
        select e.*, c.name as character_name, c.kind as character_kind
        from case_events e join characters c on c.id = e.character_id
        where e.user_id = %s
        order by e.created_at desc, e.id limit %s offset %s
        """,
        (user_id, limit, offset),
    ).fetchall()
