"""
Smart Analytics Dashboard endpoints. All computations run against the
authenticated user's own meetings only (see app/services/analytics.py
for what each metric actually is and isn't).
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.analytics import AnalyticsSummary, CategoryBreakdown, TopicFrequency, TrendPoint
from app.services import analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummary)
def analytics_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return analytics.compute_summary(db, current_user.id)


@router.get("/trend", response_model=list[TrendPoint])
def analytics_trend(weeks: int = 8, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return analytics.compute_meeting_trend(db, current_user.id, weeks=weeks)


@router.get("/topics", response_model=list[TopicFrequency])
def analytics_topics(top_n: int = 8, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return analytics.compute_topic_frequency(db, current_user.id, top_n=top_n)


@router.get("/categories", response_model=list[CategoryBreakdown])
def analytics_categories(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return analytics.compute_category_breakdown(db, current_user.id)
