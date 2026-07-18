"""
Business Analyst Mode + Document Export System. Generates BRDs, user
stories, risk reports, and stakeholder summaries from a meeting's
transcript (Markdown, tracked via the Document model), and exports
meeting summaries, action-item lists, executive reports, or any of the
above Business Analyst documents to PDF for download.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.document import Document, DocumentType
from app.models.meeting import Meeting
from app.models.user import User
from app.schemas.document import DocumentContentOut, DocumentGenerateRequest, DocumentOut
from app.schemas.export import ExportRequest, ExportResponse, ExportType
from app.services import business_analyst, pdf_export
from app.services.storage import get_binary_content, get_text_content, save_binary, save_text

router = APIRouter(prefix="/meetings/{meeting_id}/documents", tags=["documents"])

# Export types that map onto a Business Analyst Mode document type (reuse its generator/prompt).
_BUSINESS_ANALYST_EXPORTS = {
    ExportType.BRD: DocumentType.BRD,
    ExportType.USER_STORIES: DocumentType.USER_STORIES,
    ExportType.RISK_REPORT: DocumentType.RISK_REPORT,
    ExportType.STAKEHOLDER_SUMMARY: DocumentType.STAKEHOLDER_SUMMARY,
}

_DOC_TITLES = {
    ExportType.SUMMARY: "Meeting Summary",
    ExportType.ACTION_ITEMS: "Action Items",
    ExportType.EXECUTIVE_REPORT: "Executive Report",
    ExportType.BRD: "Business Requirement Document",
    ExportType.USER_STORIES: "User Stories",
    ExportType.RISK_REPORT: "Risk Report",
    ExportType.STAKEHOLDER_SUMMARY: "Stakeholder Summary",
}


def _meeting_or_404(db: Session, meeting_id: uuid.UUID, user: User) -> Meeting:
    meeting = db.get(Meeting, meeting_id)
    if meeting is None or meeting.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Meeting not found.")
    return meeting


@router.get("", response_model=list[DocumentOut])
def list_documents(meeting_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _meeting_or_404(db, meeting_id, current_user)
    return db.query(Document).filter(Document.meeting_id == meeting_id).order_by(Document.created_at.desc()).all()


@router.post("", response_model=DocumentContentOut, status_code=status.HTTP_201_CREATED)
def generate_document(
    meeting_id: uuid.UUID,
    payload: DocumentGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = _meeting_or_404(db, meeting_id, current_user)
    if not meeting.transcript:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "This meeting has no transcript yet — documents can only be generated after transcription completes.",
        )

    content = business_analyst.generate_document(payload.doc_type, meeting.transcript.raw_text)
    file_url = save_text(meeting_id, f"{payload.doc_type.value}.md", content)

    document = Document(meeting_id=meeting_id, doc_type=payload.doc_type, file_url=file_url)
    db.add(document)
    db.commit()
    db.refresh(document)

    return DocumentContentOut(id=document.id, doc_type=document.doc_type, created_at=document.created_at, content=content)


@router.get("/{document_id}", response_model=DocumentContentOut)
def get_document(
    meeting_id: uuid.UUID,
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _meeting_or_404(db, meeting_id, current_user)
    document = db.get(Document, document_id)
    if document is None or document.meeting_id != meeting_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")

    content = get_text_content(document.file_url)
    return DocumentContentOut(id=document.id, doc_type=document.doc_type, created_at=document.created_at, content=content)


@router.post("/export", response_model=ExportResponse, status_code=status.HTTP_201_CREATED)
def export_document(
    meeting_id: uuid.UUID,
    payload: ExportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = _meeting_or_404(db, meeting_id, current_user)
    export_type = payload.export_type

    if export_type == ExportType.SUMMARY:
        if not meeting.executive_summary:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "This meeting has no summary to export yet.")
        pdf_bytes = pdf_export.render_summary_pdf(meeting)
        doc_type = DocumentType.PDF_SUMMARY

    elif export_type == ExportType.ACTION_ITEMS:
        pdf_bytes = pdf_export.render_action_items_pdf(meeting)
        doc_type = DocumentType.ACTION_ITEM_LIST

    elif export_type == ExportType.EXECUTIVE_REPORT:
        if not meeting.executive_summary:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "This meeting has no summary to export yet.")
        pdf_bytes = pdf_export.render_executive_report_pdf(meeting)
        doc_type = DocumentType.EXECUTIVE_REPORT

    elif export_type in _BUSINESS_ANALYST_EXPORTS:
        doc_type = _BUSINESS_ANALYST_EXPORTS[export_type]
        # Reuse the most recently generated version of this document if one exists,
        # otherwise generate it fresh from the transcript.
        existing = (
            db.query(Document)
            .filter(Document.meeting_id == meeting_id, Document.doc_type == doc_type, Document.file_url.like("%.md"))
            .order_by(Document.created_at.desc())
            .first()
        )
        if existing:
            markdown_text = get_text_content(existing.file_url)
        else:
            if not meeting.transcript:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "This meeting has no transcript yet.")
            markdown_text = business_analyst.generate_document(doc_type, meeting.transcript.raw_text)
        pdf_bytes = pdf_export.render_markdown_document(_DOC_TITLES[export_type], meeting.title, markdown_text)

    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Unsupported export type: {export_type}")

    file_url = save_binary(meeting_id, f"{export_type.value}.pdf", pdf_bytes)
    document = Document(meeting_id=meeting_id, doc_type=doc_type, file_url=file_url)
    db.add(document)
    db.commit()
    db.refresh(document)

    return ExportResponse(
        document_id=document.id,
        download_url=f"/api/meetings/{meeting_id}/documents/{document.id}/download",
    )


@router.get("/{document_id}/download")
def download_document(
    meeting_id: uuid.UUID,
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = _meeting_or_404(db, meeting_id, current_user)
    document = db.get(Document, document_id)
    if document is None or document.meeting_id != meeting_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")

    if document.file_url.endswith(".pdf"):
        content = get_binary_content(document.file_url)
        media_type = "application/pdf"
        filename = f"{meeting.title.replace(' ', '_')}_{document.doc_type.value}.pdf"
    else:
        content = get_text_content(document.file_url).encode("utf-8")
        media_type = "text/markdown"
        filename = f"{meeting.title.replace(' ', '_')}_{document.doc_type.value}.md"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
