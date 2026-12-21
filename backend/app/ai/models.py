"""What the AI must return. Field descriptions are sent to the model as part of the schema."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class DetectedHabit(BaseModel):
    habit_key: str = Field(description="Normalized snake_case key, like late_night_scrolling")
    label: Text = Field(description="Short plain name, like Late-night scrolling")
    kind: Literal["bad", "good"]
    quote: str = Field(description="Words copied exactly from today's report")
    matches_existing_id: str | None = Field(
        description="id of the same habit from the known habits, or null if it is new"
    )
    confidence: float = Field(ge=0, le=1)


class ReportAnalysis(BaseModel):
    habits: list[DetectedHabit]
    response_type: Literal["reply_only", "evidence_added", "mission_update"]
    reply: str = Field(description="One or two friendly lines to the user")
    safety_flag: bool


class RecruitProfile(BaseModel):
    name: Text = Field(description="Playful character name")
    description: Text = Field(description="Two or three sentences about the character")


class SuspectProfile(RecruitProfile):
    triggers: list[Text] = Field(description="Likely triggers supported by the evidence")
    first_mission: Text = Field(description="One small, concrete step for today")
