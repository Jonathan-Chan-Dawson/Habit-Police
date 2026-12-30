from typing import get_args

from app.ai.models import Discovery, SuspectProfile
from app.schemas import CheckInLabel


def test_short_labels_and_fallback():
    assert all(len(value) <= 12 for value in get_args(CheckInLabel))
    profile = dict(
        name="Scroll Bandit",
        description="The phone stays out after lights out.",
        portrait_key="scroll",
        triggers=[],
        missions=[{"text": "Put the phone away", "minutes": 1}],
    )
    assert SuspectProfile(**profile, check_in_label="I scrolled").check_in_label == "I scrolled"
    assert SuspectProfile(**profile, check_in_label="Resisted").check_in_label is None
    assert SuspectProfile(**profile).check_in_label is None
    offer = Discovery(
        name="Scroll Bandit",
        habit="Late scrolling",
        kind="suspect",
        portrait_key="scroll",
        quote="I scroll every night",
        frequency="every night",
        check_in_label="This is not a short label",
    )
    assert offer.check_in_label is None
