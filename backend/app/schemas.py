"""Request and response bodies of the HTTP API."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from pydantic import AfterValidator, BaseModel, Field, StringConstraints, field_validator

HabitKind = Literal["bad", "good"]
LeadStatus = Literal["tracking", "ready", "promoted", "dismissed"]
ResponseType = Literal["reply_only", "evidence_added", "mission_update"]
MissionResult = Literal["worked", "partly", "didnt"]
MissionStatus = Literal["open", "done"]
SuspectPortrait = Literal["later", "snooze", "cloud", "scroll"]
CheckInLabel = Literal[
    "I scrolled",
    "I bought it",
    "I delayed",
    "Stayed up",
    "Overslept",
    "Drifted off",
    "Skipped it",
    "I binged",
    "Forgot",
    "Sat too long",
    "Self-doubt",
    "I was late",
    "Cut in",
    "Overthought",
    "Bit nails",
    "No breaks",
    "I snoozed",
    "I snacked",
    "I slipped",
    "I checked",
    "I watched",
    "I played",
    "I spent",
    "I smoked",
    "I drank",
    "I swore",
    "I yelled",
    "I picked",
]
RecruitPortrait = Literal["focus", "books", "riff", "strong"]
Intent = Literal["mission", "advice", "investigate"]
CaseEventKind = Literal["opened", "contained", "closed", "jailbreak", "rank_up", "mission_done"]


class Exchange(BaseModel):
    note: str = Field(max_length=5000)
    reply: str = Field(max_length=700)
    question: str = Field(default="", max_length=240)


class BeanQuestion(BaseModel):
    choice_limit: Literal[3, 4] = 3
    history: list[Exchange] = Field(default_factory=list, max_length=6)
    context: list[Annotated[str, Field(max_length=1200)]] = Field(
        default_factory=list, max_length=8
    )
    style: str = Field(default="", max_length=100)
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
    mode: Literal["General", "Advice", "Listen", "Investigate", "Backup", "Mission"]
    answers: list[Annotated[str, StringConstraints(max_length=5000)]] = Field(max_length=2)


class _LocalDay(BaseModel):
    timezone: str = Field(default="UTC", description="IANA name, such as Asia/Karachi")

    @field_validator("timezone")
    @classmethod
    def known_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (KeyError, ValueError, OSError) as exc:
            raise ValueError("unknown timezone") from exc
        return value


def _no_null_bytes(value: str) -> str:
    if "\x00" in value:
        raise ValueError("text must not contain null bytes")
    return value


def _text(max_length: int):
    limits = StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)
    return Annotated[str, limits, AfterValidator(_no_null_bytes)]


class ReportCreate(_LocalDay):
    text: _text(5000)
    mood: int | None = Field(default=None, strict=True, ge=0, le=5)


class Reference(BaseModel):
    kind: Literal["case", "recruit", "mission", "report"]
    id: UUID


class FollowUpTo(BaseModel):
    """What the user answers: their earlier message and the question the officer asked."""

    text: _text(5000)
    question: _text(500)


class AskCreate(_LocalDay):
    intent: Intent
    text: _text(5000)
    mood: int | None = Field(default=None, ge=0, le=5)
    reference: Reference | None = None
    follow_up_to: FollowUpTo | None = None


class ChatMessage(BaseModel):
    role: Literal["user", "bean"]
    text: _text(2000)


class ChatRequest(BaseModel):
    """An open conversation, oldest message first. The app keeps it. The server stores nothing."""

    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    # One line per character, lead or open mission, as the player sees them in the app.
    case_file: list[Annotated[str, Field(max_length=200)]] = Field(
        default_factory=list, max_length=40
    )

    @field_validator("messages")
    @classmethod
    def ends_with_the_user(cls, messages: list[ChatMessage]) -> list[ChatMessage]:
        if messages[-1].role != "user":
            raise ValueError("the last message must be from the user")
        return messages


class ChatReply(BaseModel):
    reply: str


class MissionOffer(BaseModel):
    """A suggestion only. POST /characters/{id}/missions saves it."""

    character_id: UUID
    character_name: str
    text: str
    minutes: int


class AskResult(BaseModel):
    reply: str
    safety_flag: bool
    follow_up: str | None
    mission: MissionOffer | None


class MissionAcceptance(BaseModel):
    text: _text(500)
    minutes: int = Field(ge=1, le=60)


class Report(BaseModel):
    evidence_leads: list[UUID] = []
    counts_as_day: bool = True
    id: UUID
    text: str
    mood: int | None
    response_type: ResponseType
    ai_reply: str
    report_date: date
    safety_flag: bool
    created_at: datetime


class Lead(BaseModel):
    id: UUID
    habit_key: str
    label: str
    kind: HabitKind
    evidence_count: int
    distinct_days: int
    first_seen: date | None
    last_seen: date | None
    status: LeadStatus


class ReadyLead(Lead):
    announcement: Literal["Suspect found!", "Recruit found!"]


class HabitFound(BaseModel):
    lead_id: UUID
    habit_key: str
    label: str
    kind: HabitKind
    quote: str
    confidence: float
    # How close the habit is to becoming a case. Null in results stored before these existed.
    distinct_days: int | None = None
    days_left: int | None = None


class ManualCharacter(BaseModel):
    kind: Literal["suspect", "recruit"]
    habit: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] = ""
    portrait_key: SuspectPortrait | RecruitPortrait | None = None
    check_in_label: CheckInLabel | None = None

    @field_validator("habit", "name")
    @classmethod
    def valid_text(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("Invalid character")
        return value


class Character(BaseModel):
    check_in_label: CheckInLabel | None = None
    practice_days: int = 0
    last_practice: date | None = None
    last_seen: date | None = None
    archived: bool = False
    id: UUID
    lead_id: UUID
    kind: Literal["suspect", "recruit"]
    name: str
    title: str
    description: str
    triggers: list[str]
    status: Literal["investigating", "contained", "closed", "jailbreak", "active"]
    rank: Literal["recruit", "private", "corporal", "sergeant"] | None
    streak: int
    clean_days: int
    portrait_key: SuspectPortrait | RecruitPortrait
    created_at: datetime


class CharacterUpdate(BaseModel):
    """A visible change caused by a report or a mission: a new suspect status or recruit rank."""

    event: Literal["contained", "closed", "jailbreak", "rank_up"]
    character: Character


class PlanDetails(BaseModel):
    name: str = Field(default="", max_length=400)
    purpose: Literal["Personal", "Countermeasure", "Training"] = "Personal"
    effort: Literal["Easy", "Standard", "Stretch"] = "Standard"
    steps: list[Annotated[str, StringConstraints(max_length=400)]] = Field(
        default_factory=list, max_length=40
    )
    people: list[UUID] = Field(default_factory=list, max_length=40)
    resource: str = Field(default="", max_length=400)
    when: str = Field(default="", max_length=16)
    zone: str = Field(default="UTC", max_length=80)

    @field_validator("people")
    @classmethod
    def unique_people(cls, people: list[UUID]) -> list[UUID]:
        if len(set(people)) != len(people):
            raise ValueError("Duplicate character")
        return people

    @field_validator("when")
    @classmethod
    def valid_schedule(cls, value: str) -> str:
        if value:
            datetime.strptime(value, "%Y-%m-%d %H:%M")
        return value


class MissionDay(_LocalDay):
    pass


class MissionCreate(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
    minutes: int = Field(ge=0, le=240, strict=True)
    plan: PlanDetails
    start: bool = False


class Mission(BaseModel):
    finished_on: date | None = None
    plan: PlanDetails | None = None
    paused_at: datetime | None = None
    cancelled: bool = False
    id: UUID
    character_id: UUID | None
    text: str
    status: MissionStatus
    result: MissionResult | None
    minutes: int
    started_at: datetime | None
    created_at: datetime


class ReportResult(BaseModel):
    report_id: UUID
    reply: str
    response_type: ResponseType
    safety_flag: bool
    habits_found: list[HabitFound]
    newly_ready_leads: list[ReadyLead]
    character_updates: list[CharacterUpdate]
    # Missions this report completed. The default covers results stored before it existed.
    missions_done: list[Mission] = []
    # False if the message only asked something or brought up an earlier report.
    counted: bool = True
    # One question the user may skip. The answer goes to POST /ask.
    follow_up: str | None = None


class Evidence(BaseModel):
    id: UUID
    report_id: UUID
    quote: str
    note: str | None
    report_date: date
    created_at: datetime


class MissionDone(Mission):
    next_mission: Mission | None
    character_updates: list[CharacterUpdate]


class CharacterDetail(Character):
    evidence: list[Evidence]
    missions: list[Mission]


class MissionResultBody(_LocalDay):
    result: MissionResult


class CaseEvent(BaseModel):
    """One entry in the case timeline. report_id is set for changes caused by a report."""

    id: UUID
    character_id: UUID
    character_name: str
    character_kind: Literal["suspect", "recruit"]
    gameplay_day: date | None = None
    event: CaseEventKind
    report_id: UUID | None
    mission_id: UUID | None
    result: MissionResult | None
    created_at: datetime


class StatsSummary(BaseModel):
    total_reports: int
    reports_last_7_days: int
    avg_mood_last_7_days: float | None
    leads_tracking: int
    leads_ready: int
    suspects_total: int
    suspects_investigating: int
    suspects_contained: int
    suspects_closed: int
    suspects_jailbreak: int
    containment_rate: float | None
    longest_current_clean_days: int
    recruits_total: int
    longest_current_streak: int
    missions_open: int
    missions_done: int
    missions_worked: int
    missions_partly: int
    missions_didnt: int
    mission_success_rate: float | None
