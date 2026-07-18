import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Transcript(Base):
    """
    One transcript per meeting. `segments_json` stores the diarized,
    timestamped segments (speaker, start, end, text) produced by
    Faster-Whisper; kept as JSON text for portability across DB engines.
    Full-text embeddings for RAG live in Chroma, keyed by meeting_id —
    not duplicated here.
    """
    __tablename__ = "transcripts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    meeting_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("meetings.id", ondelete="CASCADE"), unique=True)

    raw_text: Mapped[str] = mapped_column(Text, nullable=False)
    segments_json: Mapped[str] = mapped_column(Text, nullable=False)  # [{speaker, start, end, text}, ...]
    language: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    meeting: Mapped["Meeting"] = relationship(back_populates="transcript")
