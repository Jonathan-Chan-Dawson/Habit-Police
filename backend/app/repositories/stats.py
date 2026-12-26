from datetime import datetime, timedelta
from uuid import UUID

from psycopg import Connection


def summary_for_user(conn: Connection, user_id: UUID, now: datetime) -> dict:
    since = now - timedelta(days=7)

    report_row = conn.execute(
        """
        select
          count(*)::int as total_reports,
          count(*) filter (where created_at >= %(since)s)::int as reports_last_7_days,
          round(avg(mood) filter (where created_at >= %(since)s), 2)::float
            as avg_mood_last_7_days
        from reports
        where user_id = %(user)s and counts_as_day and not safety_flag
        """,
        {"user": user_id, "since": since},
    ).fetchone()

    lead_row = conn.execute(
        """
        select
          count(*) filter (where status = 'tracking')::int as leads_tracking,
          count(*) filter (where status = 'ready')::int as leads_ready
        from leads
        where user_id = %(user)s
        """,
        {"user": user_id},
    ).fetchone()

    char_row = conn.execute(
        """
        select
          count(*) filter (where kind = 'suspect')::int as suspects_total,
          count(*) filter (where kind = 'suspect' and status = 'investigating')::int
            as suspects_investigating,
          count(*) filter (where kind = 'suspect' and status = 'contained')::int
            as suspects_contained,
          count(*) filter (where kind = 'suspect' and status = 'closed')::int
            as suspects_closed,
          count(*) filter (where kind = 'suspect' and status = 'jailbreak')::int
            as suspects_jailbreak,
          coalesce(max(clean_days) filter (where kind = 'suspect'), 0)::int
            as longest_current_clean_days,
          count(*) filter (where kind = 'recruit')::int as recruits_total,
          coalesce(max(streak) filter (where kind = 'recruit'), 0)::int as longest_current_streak
        from characters
        where user_id = %(user)s
        """,
        {"user": user_id},
    ).fetchone()

    mission_row = conn.execute(
        """
        select
          count(*) filter (where status = 'open')::int as missions_open,
          count(*) filter (where status = 'done')::int as missions_done,
          count(*) filter (where status = 'done' and result = 'worked')::int as missions_worked,
          count(*) filter (where status = 'done' and result = 'partly')::int as missions_partly,
          count(*) filter (where status = 'done' and result = 'didnt')::int as missions_didnt
        from missions
        where user_id = %(user)s and not cancelled
        """,
        {"user": user_id},
    ).fetchone()

    suspects_total = char_row["suspects_total"]
    containment_rate = (
        round((char_row["suspects_contained"] + char_row["suspects_closed"]) / suspects_total, 2)
        if suspects_total > 0
        else None
    )

    # A skipped rating completes an attempt without voting against the strategy.
    rated = sum(
        mission_row[key] for key in ("missions_worked", "missions_partly", "missions_didnt")
    )
    mission_success_rate = round(mission_row["missions_worked"] / rated, 2) if rated > 0 else None

    return {
        **report_row,
        **lead_row,
        **char_row,
        **mission_row,
        "containment_rate": containment_rate,
        "mission_success_rate": mission_success_rate,
    }
