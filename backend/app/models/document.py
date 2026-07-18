import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class DocumentType(str, enum.Enum):
    PDF_SUMMARY = "pdf_summary"
    MEETING_REPORT = "meeting_report"
    ACTION_ITEM_LIST = "action_item_list"
    EXECUTIVE_REPORT = "executive_report"
    BRD = "brd"                          # Business Requirement Document
    USER_STORIES = "user_stories"
    RISK_REPORT = "risk_report"
    STAKEHOLDER_SUMMARY = "stakeholder_summary"


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    meeting_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("meetings.id", ondelete="CASCADE"))

    doc_type: Mapped[DocumentType] = mapped_column(Enum(DocumentType), nullable=False)
    file_url: Mapped[str] = mapped_column(String(1024), nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    meeting: Mapped["Meeting"] = relationship(back_populates="documents")


class NotificationType(str, enum.Enum):
    MEETING_SUMMARY = "meeting_summary"
    ACTION_ITEM_REMINDER = "action_item_reminder"
    DUE_DATE_ALERT = "due_date_alert"


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))

    type: Mapped[NotificationType] = mapped_column(Enum(NotificationType), nullable=False)
    message: Mapped[str] = mapped_column(String(1024), nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="notifications")
