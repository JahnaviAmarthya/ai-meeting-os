"""
Smart Analytics Dashboard computations. Everything here is a
straightforward SQL aggregation or a lightweight word-frequency count —
deliberately NOT a topic-modeling or ML pipeline. "Most discussed
topics" below is a simple frequency count over AI-extracted key points
and decisions, which is honest about what it is: a heuristic, not
semantic clustering. Swapping in a real topic model (e.g. clustering
transcript embeddings already sitting in ChromaDB) is a reasonable
Phase 5+ upgrade, noted in the docstring below.
"""
import json
import re
from collections import Counter
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.action_item import ActionItem, ActionItemStatus
from app.models.meeting import Meeting, MeetingStatus

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "to", "of", "in", "on", "for", "with", "is", "are",
    "was", "were", "be", "been", "will", "would", "should", "could", "we", "our", "us", "it",
    "this", "that", "these", "those", "as", "at", "by", "from", "team", "meeting",
}


def compute_summary(db: Session, user_id: UUID) -> dict:
    meetings = db.query(Meeting).filter(Meeting.owner_id == user_id).all()
    total_meetings = len(meetings)
    total_seconds = sum(m.duration_seconds or 0 for m in meetings)

    action_items = db.query(ActionItem).join(Meeting).filter(Meeting.owner_id == user_id).all()
    total_action_items = len(action_items)
    done = sum(1 for ai in action_items if ai.status == ActionItemStatus.DONE)
    completion_rate = round((done / total_action_items) * 100) if total_action_items else 0

    summarized_count = sum(1 for m in meetings if m.status == MeetingStatus.SUMMARIZED)
    # Productivity score: a simple composite of "how much of what's uploaded actually gets all
    # the way through the pipeline" and "how many action items get closed out" — not a
    # scientific metric, just a single glanceable number for the dashboard card.
    pipeline_completion = (summarized_count / total_meetings) if total_meetings else 0
    productivity_score = round(((pipeline_completion * 0.5) + (completion_rate / 100 * 0.5)) * 100)

    return {
        "total_meetings": total_meetings,
        "total_hours": round(total_seconds / 3600, 1),
        "total_action_items": total_action_items,
        "action_item_completion_rate": completion_rate,
        "productivity_score": productivity_score,
    }


def compute_meeting_trend(db: Session, user_id: UUID, weeks: int = 8) -> list[dict]:
    """Meetings-per-week and hours-per-week for the last N weeks, oldest first."""
    since = datetime.now(timezone.utc) - timedelta(weeks=weeks)
    meetings = (
        db.query(Meeting)
        .filter(Meeting.owner_id == user_id, Meeting.created_at >= since)
        .order_by(Meeting.created_at)
        .all()
    )

    buckets: dict[str, dict] = {}
    for m in meetings:
        week_start = (m.created_at - timedelta(days=m.created_at.weekday())).date().isoformat()
        bucket = buckets.setdefault(week_start, {"week": week_start, "meetings": 0, "hours": 0.0})
        bucket["meetings"] += 1
        bucket["hours"] += (m.duration_seconds or 0) / 3600

    return [
        {"week": k, "meetings": v["meetings"], "hours": round(v["hours"], 1)}
        for k, v in sorted(buckets.items())
    ]


def compute_topic_frequency(db: Session, user_id: UUID, top_n: int = 8) -> list[dict]:
    meetings = (
        db.query(Meeting)
        .filter(Meeting.owner_id == user_id, Meeting.key_points.isnot(None))
        .all()
    )

    words: list[str] = []
    for m in meetings:
        for field in (m.key_points, m.decisions):
            if not field:
                continue
            for phrase in json.loads(field):
                tokens = re.findall(r"[a-zA-Z]{3,}", phrase.lower())
                words.extend(t for t in tokens if t not in STOPWORDS)

    counts = Counter(words).most_common(top_n)
    return [{"topic": word, "count": count} for word, count in counts]


def compute_category_breakdown(db: Session, user_id: UUID) -> list[dict]:
    rows = (
        db.query(Meeting.category, func.count(Meeting.id))
        .filter(Meeting.owner_id == user_id)
        .group_by(Meeting.category)
        .all()
    )
    return [{"category": category.value, "count": count} for category, count in rows]
