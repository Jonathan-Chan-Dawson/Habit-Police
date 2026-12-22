from datetime import UTC, datetime


def get_now() -> datetime:
    """A dependency so tests can move through several days."""
    return datetime.now(UTC)
