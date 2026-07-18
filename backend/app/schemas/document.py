import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.document import DocumentType


class DocumentGenerateRequest(BaseModel):
    doc_type: DocumentType


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    doc_type: DocumentType
    created_at: datetime


class DocumentContentOut(DocumentOut):
    content: str
