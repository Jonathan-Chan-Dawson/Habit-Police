"""Request and response bodies of the HTTP API."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from pydantic import BaseModel, Field, StringConstraints, field_validator

HabitKind = Literal["bad", "good"]
LeadStatus = Literal["tracking", "ready", "promoted", "dismissed"]
ResponseType = Literal["reply_only", "evidence_added", "mission_update"]
MissionResult = Literal["worked", "partly", "didnt"]
MissionStatus = Literal["open", "done"]
SuspectPortrait = Literal["later", "snooze", "cloud", "scroll"]
RecruitPortrait = Literal["focus", "books", "riff", "strong"]
CaseEventKind = Literal["opened", "contained", "closed", "jailbreak", "rank_up", "mission_done"]


class Exchange(BaseModel):
    note: str = Field(max_length=5000)
    reply: str = Field(max_length=700)
    question: str = Field(default="", max_length=240)


class BeanQuestion(BaseModel):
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


class ReportCreate(_LocalDay):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
    mood: int | None = Field(default=None, strict=True, ge=0, le=5)

    @field_validator("text")
    @classmethod
    def no_null_bytes(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("text must not contain null bytes")
        return value


class Report(BaseModel):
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


class ManualCharacter(BaseModel):
    kind: Literal["suspect", "recruit"]
    habit: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] = ""
    portrait_key: SuspectPortrait | RecruitPortrait | None = None

    @field_validator("habit", "name")
    @classmethod
    def valid_text(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("Invalid character")
        return value


class Character(BaseModel):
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


class MissionCreate(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
    minutes: int = Field(ge=0, le=240, strict=True)
    plan: PlanDetails
    start: bool = False


class Mission(BaseModel):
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
    event: CaseEventKind
    report_id: UUID | None
    mission_id: UUID | None
    result: MissionResult | None
    created_at: datetime
