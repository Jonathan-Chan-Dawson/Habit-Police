"""Reset the dev user and add 5 sample reports. Needs no AI key.

It leaves one bad and one good habit with evidence on 2 days each, so one live report that
mentions either habit triggers "Suspect found!" or "Recruit found!".
"""

from datetime import UTC, datetime, timedelta

import psycopg
from psycopg.rows import dict_row

from app.config import get_settings
from app.repositories import leads, reports
from app.services.reports import refresh_lead
from scripts.migrate_local import ensure_user

SCROLL = ("late_night_scrolling", "Late-night scrolling", "bad")
WALK = ("morning_walk", "Morning walk", "good")

# (days ago, mood, text, habit, quote, reply). The latest is 2 days ago, so a live report
# falls on a new day in every timezone.
SAMPLES = [
    (6, 2, "Stayed up scrolling on my phone until 2am. Felt like a zombie at work.",
     SCROLL, "scrolling on my phone until 2am", "A 2am disturbance. I'm noting that down."),
    (5, 4, "Went for a morning walk before breakfast and felt great.",
     WALK, "Went for a morning walk", "Fresh air before breakfast? Solid work, Detective."),
    (4, 3, "Normal day. Lots of meetings, then dinner with friends.",
     None, None, "All quiet in the Compounds. Dinner sounds nice."),
    (3, 1, "Could not sleep because I was scrolling videos in bed for hours again.",
     SCROLL, "scrolling videos in bed for hours", "That scene looks familiar. Evidence filed."),
    (2, 4, "Took a morning walk around the park and got a lot done after.",
     WALK, "Took a morning walk around the park", "Two walks on record. A pattern is forming."),
]  # fmt: skip


def seed(conn: psycopg.Connection, user_id, threshold: int, now: datetime) -> None:
    ensure_user(conn, user_id, "dev@habit-police.local")
    # Characters, missions and evidence go with their leads and reports.
    conn.execute("delete from leads where user_id = %s", (user_id,))
    conn.execute("delete from reports where user_id = %s", (user_id,))
    lead_ids = {}
    for days_ago, mood, text, habit, quote, reply in SAMPLES:
        moment = now - timedelta(days=days_ago)
        report = reports.insert(
            conn,
            user_id,
            text=text,
            mood=mood,
            response_type="evidence_added" if habit else "reply_only",
            ai_reply=reply,
            report_date=moment.date(),
            created_at=moment,
        )
        if habit:
            key, label, kind = habit
            if key not in lead_ids:
                lead_ids[key] = leads.insert(
                    conn, user_id, habit_key=key, label=label, kind=kind, day=moment.date()
                )["id"]
            leads.add_evidence(conn, lead_ids[key], report["id"], quote, moment)
            refresh_lead(conn, lead_ids[key], threshold)


if __name__ == "__main__":
    settings = get_settings()
    if not settings.dev_mode:
        raise SystemExit("Refusing to run: the seed resets the dev user. Set DEV_MODE=true.")
    with psycopg.connect(
        settings.database_url, row_factory=dict_row, prepare_threshold=None
    ) as connection:
        seed(connection, settings.dev_user_id, settings.ready_threshold_days, datetime.now(UTC))
    print(f"Seeded {len(SAMPLES)} reports for dev user {settings.dev_user_id}")
