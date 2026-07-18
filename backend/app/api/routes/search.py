"""
The Meeting Memory Engine: semantic search across everything the user
has ever said in a meeting, not just one at a time. This is the same
ChromaDB collection the Copilot retrieves from — this endpoint is a
thinner "just show me the matches" surface, while /copilot/ask adds an
LLM answer on top of the same retrieval.
"""
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.meeting import Meeting, MeetingCategory
from app.models.user import User
from app.schemas.search import SearchResponse, SearchResult
from app.services import vector_store

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse)
def search_meetings(
    q: str = Query(..., min_length=1, max_length=500),
    category: MeetingCategory | None = None,
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Over-fetch from the vector store since we post-filter by category —
    # category isn't stored in Chroma's metadata (it can change after indexing).
    raw_hits = vector_store.semantic_search(owner_id=current_user.id, query=q, top_k=max(limit * 3, 15))

    results: list[SearchResult] = []
    seen_meeting_ids: set[str] = set()
    for hit in raw_hits:
        if category:
            meeting = db.get(Meeting, uuid.UUID(hit["meeting_id"]))
            if meeting is None or meeting.category != category:
                continue
            meeting_category = meeting.category
        else:
            meeting = db.get(Meeting, uuid.UUID(hit["meeting_id"]))
            if meeting is None:
                continue
            meeting_category = meeting.category

        results.append(
            SearchResult(
                meeting_id=uuid.UUID(hit["meeting_id"]),
                meeting_title=hit["meeting_title"],
                category=meeting_category,
                excerpt=hit["text"][:400],
                score=round(hit["score"], 3),
            )
        )
        if len(results) >= limit:
            break

    return SearchResponse(results=results, total=len(results))
