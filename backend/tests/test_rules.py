from datetime import UTC, date, datetime, timedelta

import pytest

from app import rules

DAY = date(2026, 12, 1)
NOON = datetime(2026, 12, 1, 12, tzinfo=UTC)


def evidence(*offsets):
    return [(DAY + timedelta(days=n), NOON + timedelta(days=n)) for n in offsets]


def test_only_distinct_days_count():
    assert rules.qualifying_days(evidence(0, 0, 0, 4), None) == 2


def test_after_dismissal_only_new_days_count():
    dismissed_at = NOON + timedelta(days=2, hours=1)
    assert rules.qualifying_days(evidence(0, 1, 2), dismissed_at) == 0
    assert rules.qualifying_days(evidence(0, 1, 2, 3, 4), dismissed_at) == 2


def test_more_evidence_on_the_day_of_dismissal_is_not_a_new_day():
    rows = [(DAY, NOON), (DAY, NOON + timedelta(hours=2))]
    assert rules.qualifying_days(rows, NOON + timedelta(hours=1)) == 0


@pytest.mark.parametrize(
    ("status", "days", "expected"),
    [
        ("tracking", 2, "tracking"),
        ("tracking", 3, "ready"),
        ("dismissed", 2, "dismissed"),
        ("dismissed", 3, "ready"),
        ("promoted", 9, "promoted"),
    ],
)
def test_lead_status(status, days, expected):
    assert rules.next_lead_status(status, days, 3) == expected


@pytest.mark.parametrize(
    ("status", "seen", "clean_days", "expected"),
    [
        ("investigating", False, 2, "investigating"),
        ("investigating", False, 3, "contained"),
        ("contained", False, 6, "contained"),
        ("contained", False, 7, "closed"),
        ("closed", False, 8, "closed"),
        ("investigating", True, 0, "investigating"),
        ("contained", True, 0, "jailbreak"),
        ("closed", True, 0, "jailbreak"),
        ("jailbreak", True, 0, "jailbreak"),
        ("jailbreak", False, 2, "jailbreak"),
        ("jailbreak", False, 3, "contained"),
    ],
)
def test_suspect_status(status, seen, clean_days, expected):
    result = rules.next_suspect_status(
        status, habit_seen=seen, clean_days=clean_days, contained_after=3, closed_after=7
    )
    assert result == expected


@pytest.mark.parametrize(
    ("streak", "rank"),
    [(0, "recruit"), (1, "recruit"), (2, "recruit"), (3, "private"), (4, "private")]
    + [(5, "corporal"), (6, "corporal"), (7, "sergeant"), (30, "sergeant")],
)
def test_rank_for_streak(streak, rank):
    assert rules.rank_for_streak(streak) == rank


def test_rank_never_drops():
    assert rules.next_rank("corporal", 1) == "corporal"
    assert rules.next_rank("private", 5) == "corporal"


@pytest.mark.parametrize(
    ("days_later", "practiced", "expected"),
    [(0, True, 4), (1, True, 5), (2, True, 1), (1, False, 4), (2, False, 0), (-1, True, 4)],
)
def test_streak(days_later, practiced, expected):
    today = DAY + timedelta(days=days_later)
    assert rules.next_streak(4, last_practice=DAY, today=today, practiced=practiced) == expected
