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


class ReportCreate(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
    mood: int = Field(ge=0, le=5)
    timezone: str = Field(default="UTC", description="IANA name, such as Asia/Karachi")

    @field_validator("text")
    @classmethod
    def no_null_bytes(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("text must not contain null bytes")
        return value

    @field_validator("timezone")
    @classmethod
    def known_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (KeyError, ValueError, OSError) as exc:
            raise ValueError("unknown timezone") from exc
        return value


class Report(BaseModel):
    id: UUID
    text: str
    mood: int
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
    first_seen: date
    last_seen: date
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


class Character(BaseModel):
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
    """A visible change caused by a report: a new suspect status or a new recruit rank."""

    event: Literal["contained", "closed", "jailbreak", "rank_up"]
    character: Character


class ReportResult(BaseModel):
    report_id: UUID
    reply: str
    response_type: ResponseType
    safety_flag: bool
    habits_found: list[HabitFound]
    newly_ready_leads: list[ReadyLead]
    character_updates: list[CharacterUpdate]


class Evidence(BaseModel):
    id: UUID
    report_id: UUID
    quote: str
    note: str | None
    report_date: date
    created_at: datetime


class Mission(BaseModel):
    id: UUID
    character_id: UUID
    text: str
    status: MissionStatus
    result: MissionResult | None
    created_at: datetime


class CharacterDetail(Character):
    evidence: list[Evidence]
    missions: list[Mission]


class MissionResultBody(BaseModel):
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
