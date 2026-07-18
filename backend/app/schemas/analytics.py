from pydantic import BaseModel


class AnalyticsSummary(BaseModel):
    total_meetings: int
    total_hours: float
    total_action_items: int
    action_item_completion_rate: int
    productivity_score: int


class TrendPoint(BaseModel):
    week: str
    meetings: int
    hours: float


class TopicFrequency(BaseModel):
    topic: str
    count: int


class CategoryBreakdown(BaseModel):
    category: str
    count: int
