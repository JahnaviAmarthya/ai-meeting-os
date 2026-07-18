import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.action_item import ActionItemStatus, Priority
from app.models.meeting import MeetingCategory, MeetingStatus


class MeetingCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    category: MeetingCategory = MeetingCategory.OTHER
    scheduled_at: datetime | None = None


class MeetingUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    category: MeetingCategory | None = None


class MeetingListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    category: MeetingCategory
    status: MeetingStatus
    duration_seconds: float | None
    recorded_at: datetime | None
    created_at: datetime


class TranscriptSegmentOut(BaseModel):
    speaker: str
    start: float
    end: float
    text: str


class TranscriptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    raw_text: str
    language: str | None
    segments: list[TranscriptSegmentOut]


class SummaryOut(BaseModel):
    executive_summary: str | None
    key_points: list[str]
    decisions: list[str]
    risks: list[str]
    open_questions: list[str]


class MeetingDetail(MeetingListItem):
    source_file_url: str | None
    summary: SummaryOut | None = None
    transcript: TranscriptOut | None = None
    action_items: list["ActionItemOut"] = []


class ActionItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    task: str
    owner_name_raw: str | None
    due_date: date | None
    priority: Priority
    status: ActionItemStatus
    dependencies: list[str] = []


class ActionItemUpdate(BaseModel):
    status: ActionItemStatus | None = None
    priority: Priority | None = None
    due_date: date | None = None
    task: str | None = Field(default=None, min_length=1, max_length=512)


class MeetingListResponse(BaseModel):
    meetings: list[MeetingListItem]
    total: int


class CopilotAskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    meeting_id: uuid.UUID | None = None


class CopilotSource(BaseModel):
    meeting_id: uuid.UUID
    meeting_title: str
    excerpt: str


class CopilotAskResponse(BaseModel):
    answer: str
    sources: list[CopilotSource]
