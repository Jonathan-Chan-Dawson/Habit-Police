"""Game rules. Pure functions only: no database and no AI."""

from collections.abc import Iterable
from datetime import date, datetime, timedelta

RANKS = ("recruit", "private", "corporal", "sergeant")
_RANK_STREAKS = ((7, "sergeant"), (5, "corporal"), (3, "private"))


def qualifying_days(
    evidence: Iterable[tuple[date, datetime]], dismissed_at: datetime | None
) -> int:
    """Count the distinct days that count towards "ready".

    `evidence` holds (report_date, created_at) pairs. After a dismissal only new days count,
    so more evidence on a day the user already dismissed does not.
    """
    rows = list(evidence)
    if dismissed_at is None:
        return len({day for day, _ in rows})
    dismissed_days = {day for day, created_at in rows if created_at <= dismissed_at}
    new_days = {day for day, created_at in rows if created_at > dismissed_at}
    return len(new_days - dismissed_days)


def next_lead_status(status: str, days: int, threshold: int) -> str:
    if status in ("tracking", "dismissed") and days >= threshold:
        return "ready"
    return status


def next_suspect_status(
    status: str, *, habit_seen: bool, clean_days: int, contained_after: int, closed_after: int
) -> str:
    if habit_seen:
        return "jailbreak" if status in ("contained", "closed") else status
    if clean_days >= closed_after:
        return "closed"
    if clean_days >= contained_after and status != "closed":
        return "contained"
    return status


def next_streak(streak: int, *, last_practice: date, today: date, practiced: bool) -> int:
    """Consecutive days of practice. A fully missed day breaks the streak."""
    if today <= last_practice:
        return streak
    kept = today == last_practice + timedelta(days=1)
    if practiced:
        return streak + 1 if kept else 1
    return streak if kept else 0


def rank_for_streak(streak: int) -> str:
    return next((rank for days, rank in _RANK_STREAKS if streak >= days), "recruit")


def next_rank(current: str, streak: int) -> str:
    """Ranks are earned for good: a broken streak never demotes a recruit."""
    return max(current, rank_for_streak(streak), key=RANKS.index)
