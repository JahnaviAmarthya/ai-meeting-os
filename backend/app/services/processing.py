"""
Orchestrates the full post-upload pipeline:

    audio -> transcribe -> [summarize, extract action items, index for RAG]

Runs as a FastAPI BackgroundTask today; `process_meeting` takes only a
meeting_id so it drops into Celery/RQ as a task body unchanged once
volume justifies a real queue.

The three Phase 3 steps (summary, action items, vector indexing) are
each wrapped in their own try/except: a transcript is useful on its own,
so a Gemini hiccup on one step shouldn't discard a successful
transcription or block the other two steps.
"""
import json
import logging
import uuid
from datetime import date

from app.db.session import SessionLocal
from app.models.action_item import ActionItem, Priority
from app.models.meeting import Meeting, MeetingStatus
from app.models.transcript import Transcript
from app.services import llm, vector_store
from app.services.notifications import notify_meeting_summary_ready
from app.services.storage import get_local_path
from app.services.transcription import transcribe_audio

logger = logging.getLogger(__name__)

VALID_PRIORITIES = {p.value for p in Priority}


def _parse_due_date(raw: str | None) -> date | None:
    if not raw:
        return None
    try:
        return date.fromisoformat(raw)
    except ValueError:
        return None


def _run_summary_step(db, meeting: Meeting) -> None:
    try:
        summary = llm.generate_summary(meeting.transcript.raw_text)
        meeting.executive_summary = summary["executive_summary"]
        meeting.key_points = json.dumps(summary["key_points"])
        meeting.decisions = json.dumps(summary["decisions"])
        meeting.risks = json.dumps(summary["risks"])
        meeting.open_questions = json.dumps(summary["open_questions"])
        db.commit()
    except Exception:
        logger.exception("Summary generation failed for meeting %s", meeting.id)
        db.rollback()


def _run_action_items_step(db, meeting: Meeting) -> None:
    try:
        items = llm.extract_action_items(meeting.transcript.raw_text)
        for item in items:
            priority = item.get("priority") if item.get("priority") in VALID_PRIORITIES else "medium"
            # Owner matching against a real team directory needs an org-membership model
            # (not built yet) — for now we only auto-assign when the extracted name matches
            # the meeting owner themselves; everything else stays unassigned but visible.
            owner_id = None
            owner_name = item.get("owner_name")
            if owner_name and owner_name.strip().lower() in (meeting.owner.full_name or "").lower():
                owner_id = meeting.owner_id

            db.add(
                ActionItem(
                    meeting_id=meeting.id,
                    owner_id=owner_id,
                    task=item.get("task", "").strip() or "Untitled task",
                    owner_name_raw=owner_name,
                    due_date=_parse_due_date(item.get("due_date")),
                    priority=Priority(priority),
                    dependencies=json.dumps(item.get("dependencies", [])),
                )
            )
        db.commit()
    except Exception:
        logger.exception("Action item extraction failed for meeting %s", meeting.id)
        db.rollback()


def _run_indexing_step(meeting: Meeting) -> None:
    try:
        segments = json.loads(meeting.transcript.segments_json)
        vector_store.index_meeting(meeting.id, meeting.owner_id, meeting.title, segments)
    except Exception:
        logger.exception("Vector indexing failed for meeting %s", meeting.id)


def process_meeting(meeting_id: uuid.UUID) -> None:
    db = SessionLocal()
    try:
        meeting = db.get(Meeting, meeting_id)
        if meeting is None or meeting.source_file_url is None:
            logger.error("process_meeting: meeting %s missing or has no source file", meeting_id)
            return

        meeting.status = MeetingStatus.PROCESSING
        db.commit()

        audio_path = get_local_path(meeting.source_file_url)
        result = transcribe_audio(audio_path)

        transcript = Transcript(
            meeting_id=meeting.id,
            raw_text=result.raw_text,
            segments_json=json.dumps(result.segments),
            language=result.language,
        )
        db.add(transcript)

        meeting.duration_seconds = result.duration
        meeting.status = MeetingStatus.TRANSCRIBED
        db.commit()
        db.refresh(meeting)  # picks up meeting.transcript relationship

    except Exception:
        logger.exception("process_meeting transcription failed for %s", meeting_id)
        db.rollback()
        meeting = db.get(Meeting, meeting_id)
        if meeting:
            meeting.status = MeetingStatus.FAILED
            db.commit()
        db.close()
        return

    # Transcript succeeded — these three steps are best-effort on top of it.
    _run_summary_step(db, meeting)
    _run_action_items_step(db, meeting)
    _run_indexing_step(meeting)

    meeting.status = MeetingStatus.SUMMARIZED
    db.commit()

    try:
        notify_meeting_summary_ready(db, meeting)
    except Exception:
        logger.exception("Failed to send summary-ready notification for meeting %s", meeting.id)

    db.close()
