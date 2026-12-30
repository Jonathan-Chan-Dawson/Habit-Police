"""What the AI must return. Field descriptions are sent to the model as part of the schema."""

from typing import Annotated, Literal, get_args

from pydantic import (
    BaseModel,
    BeforeValidator,
    Field,
    StringConstraints,
    ValidationError,
    field_validator,
)

from app.schemas import CheckInLabel

# Bad display copy must never discard an otherwise valid discovery or profile.
SuggestedLabel = Annotated[
    CheckInLabel | None,
    BeforeValidator(lambda v: v if v in get_args(CheckInLabel) else None),
]

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class DetectedHabit(BaseModel):
    recurrence_quote: str = Field(
        default="", description="Exact phrase showing this action repeats"
    )
    habit_key: str = Field(description="Normalized snake_case key, like late_night_scrolling")
    label: Text = Field(description="Short plain name, like Late-night scrolling")
    kind: Literal["bad", "good"]
    quote: str = Field(description="Words copied exactly from today's report")
    matches_existing_id: str | None = Field(
        description="id of the same habit from the known habits, or null if it is new"
    )
    confidence: float = Field(ge=0, le=1)


class MissionOutcome(BaseModel):
    mission_id: str = Field(description="id from open_missions")
    result: Literal["worked", "partly", "didnt"]


class Finding(BaseModel):
    label: Literal["Situation", "Behavior", "Consequence"]
    quote: Text = Field(max_length=160)


class Discovery(BaseModel):
    """A read-only invitation. Only the user can submit a character."""

    kind: Literal["suspect", "recruit"]
    habit: Text = Field(max_length=40)
    check_in_label: SuggestedLabel = None
    name: Text = Field(max_length=30)
    portrait_key: Literal["later", "snooze", "cloud", "scroll", "focus", "books", "riff", "strong"]
    quote: Text = Field(max_length=160, description="Exact user words describing their action")
    frequency: Text = Field(max_length=100, description="Exact user words showing repetition")


class Guidance(BaseModel):
    safety_flag: bool = False
    discovery: Discovery | None = None
    findings: list[Finding] = Field(default_factory=list, max_length=3)
    steps: list[Annotated[str, Field(max_length=180)]] = Field(default_factory=list, max_length=6)
    question: str = Field(default="", max_length=240)
    choices: list[Annotated[str, Field(max_length=48)]] = Field(default_factory=list, max_length=4)
    reply: Text = Field(max_length=700)
    goal: str = Field(default="", max_length=400)
    minutes: int = Field(default=0, ge=0, le=240)

    @field_validator("goal", "minutes", mode="before")
    @classmethod
    def no_task_defaults(cls, value, info):
        if value is None:
            return "" if info.field_name == "goal" else 0
        return value

    # A malformed optional card must not discard a valid response or a safety flag.
    @field_validator("discovery", mode="wrap")
    @classmethod
    def validate_offer(cls, value, handler):
        try:
            return handler(value)
        except ValidationError:
            # A verbatim short action can stand in for an overly verbose habit title.
            # The service still verifies its source and the portrait's department.
            if (
                isinstance(value, dict)
                and isinstance(value.get("habit"), str)
                and len(value["habit"]) > 40
            ):
                try:
                    return handler({**value, "habit": value.get("quote")})
                except ValidationError:
                    pass
            return None

    @field_validator("steps", "choices", "findings", "question", mode="wrap")
    @classmethod
    def validate_optional_content(cls, value, handler, info):
        try:
            return handler(value)
        except ValidationError:
            return "" if info.field_name == "question" else []


class ReportAnalysis(BaseModel):
    habits: list[DetectedHabit] = Field(description="All distinct actions, one exact quote each")
    response_type: Literal["reply_only", "evidence_added", "mission_update"]
    reply: str = Field(description="One or two friendly lines to the user")
    safety_flag: bool
    mission_results: list[MissionOutcome] = Field(
        default_factory=list, description="Open missions the user says they tried"
    )
    is_report: bool = Field(
        default=True,
        description="false if the message only asks something or only brings up an earlier report",
    )
    follow_up: str | None = Field(
        default=None, description="One short optional question, or null, which is the usual answer"
    )


class PlannedMission(BaseModel):
    text: Text = Field(description="One small, concrete step")
    minutes: int = Field(ge=1, le=60, description="How long it takes, usually 2 to 15")


class OfficerAnswer(BaseModel):
    reply: str = Field(description="The answer to the user, two or three short sentences")
    safety_flag: bool
    follow_up: str | None = Field(
        default=None, description="One short optional question, or null if none would help"
    )
    mission: PlannedMission | None = Field(
        default=None, description="Only when the intent is mission: the suggested step"
    )
    character_id: str | None = Field(
        default=None, description="id from known_characters that the mission is for, or null"
    )


class _Profile(BaseModel):
    name: Text = Field(description="Playful character name")
    description: Text = Field(description="Two or three sentences about the character")
    missions: list[PlannedMission] = Field(
        min_length=1, max_length=5, description="Three missions, from easiest to hardest"
    )


class RecruitProfile(_Profile):
    portrait_key: Literal["focus", "books", "riff", "strong"] = Field(
        description="Picture closest to the habit: focus = study or focused work, books = "
        "reading or learning, riff = music or creative practice, strong = exercise or movement"
    )


class SuspectProfile(_Profile):
    check_in_label: SuggestedLabel = None
    portrait_key: Literal["later", "snooze", "cloud", "scroll"] = Field(
        description="Picture closest to the habit: later = putting things off, snooze = sleep "
        "and oversleeping, cloud = daydreaming or drifting off, scroll = phone and screens"
    )
    triggers: list[Text] = Field(description="Likely triggers supported by the evidence")


def clean_question(question: str | None) -> str | None:
    """Drop anything that is not a short question. Models sometimes write "null" as text."""
    question = (question or "").strip()
    is_question = any(mark in question for mark in "?\uff1f\u061f")  # also Chinese and Arabic
    return question if is_question and len(question) <= 300 else None
