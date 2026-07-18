import uuid
from enum import Enum

from pydantic import BaseModel


class ExportType(str, Enum):
    SUMMARY = "summary"
    ACTION_ITEMS = "action_items"
    EXECUTIVE_REPORT = "executive_report"
    BRD = "brd"
    USER_STORIES = "user_stories"
    RISK_REPORT = "risk_report"
    STAKEHOLDER_SUMMARY = "stakeholder_summary"


class ExportRequest(BaseModel):
    export_type: ExportType


class ExportResponse(BaseModel):
    document_id: uuid.UUID
    download_url: str
