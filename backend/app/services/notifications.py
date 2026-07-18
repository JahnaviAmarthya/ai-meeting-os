"""
Generates in-app Notification rows and (best-effort) sends the
matching email. Every notification is written to the DB regardless of
whether SMTP is configured, so the in-app notification bell always
works even in environments without email set up.
"""
import logging
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models.action_item import ActionItem, ActionItemStatus
from app.models.document import Notification, NotificationType
from app.models.meeting import Meeting
from app.services.email import send_email

logger = logging.getLogger(__name__)


def notify_meeting_summary_ready(db: Session, meeting: Meeting) -> None:
    owner = meeting.owner
    message = f'Your summary for "{meeting.title}" is ready.'

    db.add(Notification(user_id=owner.id, type=NotificationType.MEETING_SUMMARY, message=message))
    db.commit()

    send_email(
        owner.email,
        subject=f"Summary ready: {meeting.title}",
        body_text=f"{message}\n\n{meeting.executive_summary or ''}",
    )


def check_due_date_alerts(db: Session, user_id, within_days: int = 1) -> int:
    """
    Finds this user's open action items due within `within_days` that
    haven't already been reminded about, creates a Notification + email
    for each, and marks them so they aren't re-sent every time this
    runs. Intended to be invoked by a periodic job (cron / Celery beat)
    in production; exposed as a manually-triggerable endpoint here
    since this environment has no task scheduler.
    """
    cutoff = date.today() + timedelta(days=within_days)

    due_items = (
        db.query(ActionItem)
        .join(Meeting)
        .filter(
            Meeting.owner_id == user_id,
            ActionItem.status != ActionItemStatus.DONE,
            ActionItem.due_date.isnot(None),
            ActionItem.due_date <= cutoff,
            ActionItem.reminder_sent.is_(False),
        )
        .all()
    )

    if not due_items:
        return 0

    owner_email = due_items[0].meeting.owner.email
    for item in due_items:
        message = f'"{item.task}" is due {item.due_date.isoformat()}.'
        db.add(Notification(user_id=item.meeting.owner_id, type=NotificationType.DUE_DATE_ALERT, message=message))
        item.reminder_sent = True

    db.commit()

    send_email(
        owner_email,
        subject=f"{len(due_items)} action item(s) due soon",
        body_text="\n".join(f"- {i.task} (due {i.due_date.isoformat()})" for i in due_items),
    )
    return len(due_items)
