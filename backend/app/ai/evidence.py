"""Shared grounding checks for connected and session-only AI. No database access."""

import re
from typing import get_args

from app.ai.client import HabitAI
from app.ai.models import DetectedHabit, Guidance
from app.schemas import BeanQuestion, RecruitPortrait, SuspectPortrait


def guidance(ai: HabitAI, body: BeanQuestion) -> Guidance:
    answer = ai.ask(body.model_dump(exclude_unset=True))
    if answer.safety_flag:
        return Guidance(safety_flag=True, reply=answer.reply, goal="", minutes=0)
    # UI shortcuts are requests, never observations about the user's behavior.
    skip = body.text.startswith("Skip this question")
    notes = [
        note
        for note in [body.text, *(turn.note for turn in body.history)]
        if not note.startswith(
            ("Skip this question", "Ask me one helpful", "Turn this into one practical mission")
        )
    ]
    verified = {
        item.label: item
        for item in answer.findings
        if body.mode == "Investigate" and any(item.quote in note for note in notes)
    }
    # Never turn an attachment or an assistant's suggestion into a discovery.
    offer = answer.discovery
    if offer and (
        skip
        or body.mode not in ("Investigate", "General")
        or not any(offer.quote in note for note in notes)
        or not any(offer.frequency in note for note in notes)
        or offer.portrait_key
        not in get_args(RecruitPortrait if offer.kind == "recruit" else SuspectPortrait)
    ):
        offer = None
    if body.mode == "Listen":
        return Guidance(reply=answer.reply, goal="", minutes=0)
    allow_question = (
        body.mode in ("Investigate", "General")
        and not skip
        and not offer
        and not answer.goal
        and "no questions" not in body.style
        and bool(answer.question)
    )
    # Earlier mobile builds reject the entire response if given a fourth option.
    return answer.model_copy(
        update={
            "findings": list(verified.values()),
            "discovery": offer,
            "question": answer.question if allow_question else "",
            "choices": answer.choices[: body.choice_limit] if allow_question else [],
        }
    )


# A single report can establish a pattern, never additional days of progress.
_FREQUENCY = re.compile(
    r"\b(?:every(?:day| (?:single )?(?:day|morning|night|evening|week|weekday|time))"
    r"|most (?:days|nights|mornings|evenings|weeks)|daily|nightly|each (?:day|night|morning)"
    r"|(?:twice|three times|\d+ times) (?:a|per) week)\b",
    re.I,
)


def explicit_pattern(text: str, habit: DetectedHabit, quote: str, single: bool) -> bool:
    # Require the cue in the same clause as the action, not in a separate goal or denial.
    for clause in re.split(r"[.!?;\n]|\b(?:but|and|instead)\b", text, flags=re.I):
        if quote.lower() not in clause.lower():
            continue
        # Keep first-person shorthand ("scrolling every night"), but don't
        # fast-track a pattern clearly attributed to someone else.
        if re.search(
            r"\b(?:he|she|they|my (?:friend|roommate|partner|brother|sister))\b", clause, re.I
        ) and not re.search(r"\b(?:I|we)\b", clause, re.I):
            continue
        cue = habit.recurrence_quote.strip()
        if (not cue or not find_quote(clause, cue)) and not single:
            continue
        if re.search(
            r"\b(?:not|never|no longer|used to|want|plan|will|should|might|if|wish|"
            r"trying to|going to|hope|intend|start|goal|don.t|didn.t|haven.t|"
            r"stopped|quit|gave up|no more|would|could|avoided)\b",
            clause,
            re.I,
        ):
            continue
        if _FREQUENCY.search(cue if not single else clause):
            return True
    return False


def find_quote(text: str, quote: str) -> str | None:
    """Return the report's own words matching `quote`, or None if the AI made them up.

    Differences in case, spacing and curly quotes are tolerated.
    """
    words = quote.strip(' \t\r\n"“”.…').split()
    if not words:
        return None
    pattern = r"\s+".join(re.escape(word) for word in words)
    pattern = re.sub("['‘’]", "['‘’]", pattern)
    pattern = re.sub('["“”]', '["“”]', pattern)
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(0) if match else None


_PAST = re.compile(
    r"\b(yesterday|last (?:week|month|year)|used to|back then|in the past|"
    r"(?:days?|weeks?|months?|years?) ago|earlier report)\b",
    re.I,
)


def current_observations(text: str, habits: list[DetectedHabit]) -> list[DetectedHabit]:
    """Reject clear historical clauses even when the model calls them new evidence."""
    clauses = re.split(r"[.!?;\n]|\bbut\b", text, flags=re.I)
    current = [part for part in clauses if part.strip() and not _PAST.search(part)]
    return [habit for habit in habits if any(find_quote(part, habit.quote) for part in current)]


def mentions_history(text: str) -> bool:
    return bool(_PAST.search(text))
