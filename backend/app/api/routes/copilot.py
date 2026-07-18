"""
The AI Meeting Copilot: retrieval-augmented Q&A over a user's own
meetings. Retrieval is always scoped to `current_user.id` — the vector
store query filters on `owner_id`, so one user can never surface
another user's transcript chunks even by accident.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.meeting import Meeting
from app.models.user import User
from app.schemas.meeting import CopilotAskRequest, CopilotAskResponse, CopilotSource
from app.services import llm, vector_store

router = APIRouter(prefix="/copilot", tags=["copilot"])


@router.post("/ask", response_model=CopilotAskResponse)
def ask_copilot(payload: CopilotAskRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if payload.meeting_id:
        meeting = db.get(Meeting, payload.meeting_id)
        if meeting is None or meeting.owner_id != current_user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Meeting not found.")

    hits = vector_store.semantic_search(
        owner_id=current_user.id,
        query=payload.question,
        top_k=6,
        meeting_id=payload.meeting_id,
    )

    if not hits:
        return CopilotAskResponse(
            answer="I couldn't find anything in your indexed meetings related to that question yet. "
            "Meetings need to finish processing before they're searchable.",
            sources=[],
        )

    context = "\n\n".join(f"[{h['meeting_title']}]: {h['text']}" for h in hits)
    answer = llm.answer_with_context(payload.question, context)

    sources = [
        CopilotSource(meeting_id=uuid.UUID(h["meeting_id"]), meeting_title=h["meeting_title"], excerpt=h["text"][:280])
        for h in hits
    ]
    return CopilotAskResponse(answer=answer, sources=sources)
