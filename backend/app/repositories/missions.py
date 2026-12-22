from uuid import UUID

from psycopg import Connection


def insert(conn: Connection, user_id: UUID, character_id: UUID, text: str) -> dict:
    return conn.execute(
        "insert into missions (user_id, character_id, text) values (%s, %s, %s) returning *",
        (user_id, character_id, text),
    ).fetchone()


def list_for_character(conn: Connection, character_id: UUID) -> list[dict]:
    return conn.execute(
        "select * from missions where character_id = %s order by created_at", (character_id,)
    ).fetchall()


def list_for_user(conn: Connection, user_id: UUID, status: str | None = None) -> list[dict]:
    return conn.execute(
        """
        select * from missions
        where user_id = %(user)s and (%(status)s::text is null or status = %(status)s)
        order by created_at desc, id
        """,
        {"user": user_id, "status": status},
    ).fetchall()


def get_for_update(conn: Connection, user_id: UUID, mission_id: UUID) -> dict | None:
    return conn.execute(
        "select * from missions where id = %s and user_id = %s for update", (mission_id, user_id)
    ).fetchone()


def finish(conn: Connection, mission_id: UUID, result: str) -> dict:
    return conn.execute(
        "update missions set status = 'done', result = %s where id = %s returning *",
        (result, mission_id),
    ).fetchone()
