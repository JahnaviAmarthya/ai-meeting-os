import json
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.action_item import ActionItem
from app.models.meeting import Meeting, MeetingCategory, MeetingStatus
from app.models.user import User
from app.schemas.meeting import (
    ActionItemOut,
    ActionItemUpdate,
    MeetingDetail,
    MeetingListResponse,
    MeetingUpdate,
    SummaryOut,
    TranscriptOut,
)
from app.services.processing import process_meeting
from app.services.storage import delete_file, save_upload, validate_upload
from app.services import vector_store

router = APIRouter(prefix="/meetings", tags=["meetings"])


def _meeting_or_404(db: Session, meeting_id: uuid.UUID, user: User) -> Meeting:
    meeting = db.get(Meeting, meeting_id)
    if meeting is None or meeting.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Meeting not found.")
    return meeting


def _to_detail(meeting: Meeting) -> MeetingDetail:
    transcript_out = None
    if meeting.transcript:
        transcript_out = TranscriptOut(
            raw_text=meeting.transcript.raw_text,
            language=meeting.transcript.language,
            segments=json.loads(meeting.transcript.segments_json),
        )

    summary_out = None
    if meeting.executive_summary is not None:
        summary_out = SummaryOut(
            executive_summary=meeting.executive_summary,
            key_points=json.loads(meeting.key_points) if meeting.key_points else [],
            decisions=json.loads(meeting.decisions) if meeting.decisions else [],
            risks=json.loads(meeting.risks) if meeting.risks else [],
            open_questions=json.loads(meeting.open_questions) if meeting.open_questions else [],
        )

    action_items_out = [
        ActionItemOut(
            id=ai.id,
            task=ai.task,
            owner_name_raw=ai.owner_name_raw,
            due_date=ai.due_date,
            priority=ai.priority,
            status=ai.status,
            dependencies=json.loads(ai.dependencies) if ai.dependencies else [],
        )
        for ai in meeting.action_items
    ]

    data = {
        "id": meeting.id,
        "title": meeting.title,
        "category": meeting.category,
        "status": meeting.status,
        "duration_seconds": meeting.duration_seconds,
        "recorded_at": meeting.recorded_at,
        "created_at": meeting.created_at,
        "source_file_url": meeting.source_file_url,
        "summary": summary_out,
        "transcript": transcript_out,
        "action_items": action_items_out,
    }
    return MeetingDetail.model_validate(data)


@router.get("", response_model=MeetingListResponse)
def list_meetings(
    category: MeetingCategory | None = None,
    status_filter: MeetingStatus | None = Query(default=None, alias="status"),
    search: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Meeting).filter(Meeting.owner_id == current_user.id)
    if category:
        query = query.filter(Meeting.category == category)
    if status_filter:
        query = query.filter(Meeting.status == status_filter)
    if search:
        query = query.filter(Meeting.title.ilike(f"%{search}%"))

    meetings = query.order_by(desc(Meeting.created_at)).all()
    return MeetingListResponse(meetings=meetings, total=len(meetings))


@router.post("/upload", response_model=MeetingDetail, status_code=status.HTTP_201_CREATED)
def upload_meeting(
    background_tasks: BackgroundTasks,
    title: str = Query(..., min_length=1, max_length=255),
    category: MeetingCategory = Query(default=MeetingCategory.OTHER),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ext = validate_upload(file)

    meeting = Meeting(owner_id=current_user.id, title=title, category=category, status=MeetingStatus.UPLOADED)
    db.add(meeting)
    db.commit()
    db.refresh(meeting)

    try:
        file_url = save_upload(meeting.id, file, ext)
    except HTTPException:
        db.delete(meeting)
        db.commit()
        raise

    meeting.source_file_url = file_url
    db.commit()
    db.refresh(meeting)

    background_tasks.add_task(process_meeting, meeting.id)

    return _to_detail(meeting)


@router.get("/{meeting_id}", response_model=MeetingDetail)
def get_meeting(meeting_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    meeting = _meeting_or_404(db, meeting_id, current_user)
    return _to_detail(meeting)


@router.patch("/{meeting_id}", response_model=MeetingDetail)
def update_meeting(
    meeting_id: uuid.UUID,
    payload: MeetingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = _meeting_or_404(db, meeting_id, current_user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(meeting, field, value)
    db.commit()
    db.refresh(meeting)
    return _to_detail(meeting)


@router.delete("/{meeting_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_meeting(meeting_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    meeting = _meeting_or_404(db, meeting_id, current_user)
    if meeting.source_file_url:
        delete_file(meeting.source_file_url)
    try:
        vector_store.delete_meeting(meeting.id)
    except Exception:
        pass  # best-effort — a stale vector chunk is harmless if this fails
    db.delete(meeting)
    db.commit()


@router.patch("/{meeting_id}/action-items/{action_item_id}", response_model=ActionItemOut)
def update_action_item(
    meeting_id: uuid.UUID,
    action_item_id: uuid.UUID,
    payload: ActionItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _meeting_or_404(db, meeting_id, current_user)  # confirms ownership of the parent meeting
    action_item = db.get(ActionItem, action_item_id)
    if action_item is None or action_item.meeting_id != meeting_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Action item not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(action_item, field, value)
    db.commit()
    db.refresh(action_item)

    return ActionItemOut(
        id=action_item.id,
        task=action_item.task,
        owner_name_raw=action_item.owner_name_raw,
        due_date=action_item.due_date,
        priority=action_item.priority,
        status=action_item.status,
        dependencies=json.loads(action_item.dependencies) if action_item.dependencies else [],
    )


@router.post("/{meeting_id}/retry", response_model=MeetingDetail)
def retry_processing(
    meeting_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Re-run transcription for a meeting stuck in FAILED status."""
    meeting = _meeting_or_404(db, meeting_id, current_user)
    if meeting.status != MeetingStatus.FAILED:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only failed meetings can be retried.")
    if not meeting.source_file_url:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This meeting has no source file to reprocess.")

    meeting.status = MeetingStatus.UPLOADED
    db.commit()
    background_tasks.add_task(process_meeting, meeting.id)
    return _to_detail(meeting)
