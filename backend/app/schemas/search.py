import uuid

from pydantic import BaseModel

from app.models.meeting import MeetingCategory


class SearchResult(BaseModel):
    meeting_id: uuid.UUID
    meeting_title: str
    category: MeetingCategory
    excerpt: str
    score: float


class SearchResponse(BaseModel):
    results: list[SearchResult]
    total: int
