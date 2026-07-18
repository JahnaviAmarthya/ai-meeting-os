import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, Float, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class MeetingStatus(str, enum.Enum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    TRANSCRIBED = "transcribed"
    SUMMARIZED = "summarized"
    FAILED = "failed"


class MeetingCategory(str, enum.Enum):
    STANDUP = "standup"
    PLANNING = "planning"
    CLIENT = "client"
    ONE_ON_ONE = "one_on_one"
    ALL_HANDS = "all_hands"
    OTHER = "other"


class Meeting(Base):
    __tablename__ = "meetings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[MeetingCategory] = mapped_column(Enum(MeetingCategory), default=MeetingCategory.OTHER)
    status: Mapped[MeetingStatus] = mapped_column(Enum(MeetingStatus), default=MeetingStatus.UPLOADED)

    source_file_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)

    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recorded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # AI-generated fields (populated in Phase 3)
    executive_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    key_points: Mapped[str | None] = mapped_column(Text, nullable=True)          # JSON-encoded list
    decisions: Mapped[str | None] = mapped_column(Text, nullable=True)           # JSON-encoded list
    risks: Mapped[str | None] = mapped_column(Text, nullable=True)               # JSON-encoded list
    open_questions: Mapped[str | None] = mapped_column(Text, nullable=True)      # JSON-encoded list

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow
    )

    owner: Mapped["User"] = relationship(back_populates="meetings")
    transcript: Mapped["Transcript"] = relationship(back_populates="meeting", uselist=False, cascade="all, delete-orphan")
    action_items: Mapped[list["ActionItem"]] = relationship(back_populates="meeting", cascade="all, delete-orphan")
    documents: Mapped[list["Document"]] = relationship(back_populates="meeting", cascade="all, delete-orphan")
