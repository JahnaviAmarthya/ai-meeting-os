"""
Document Export System: renders meeting summaries, action-item lists,
executive reports, and Business Analyst Mode documents to PDF using
reportlab (pure-Python, no system dependencies like wkhtmltopdf/Pango —
matters for portability across Render/Railway-style deploy targets).

`_render_markdown_lite` is a deliberately small Markdown subset (#/##
headings, "- " bullets, "|"-delimited table rows) rather than a full
CommonMark renderer — good enough for the structured, LLM-generated
documents this app produces, not intended as a general-purpose
Markdown-to-PDF tool.
"""
import io
from datetime import date, datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    ListFlowable,
    ListItem,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ACCENT = colors.HexColor("#7C3AED")
TEXT_DARK = colors.HexColor("#0B0F19")
TEXT_MUTED = colors.HexColor("#475569")

_styles = getSampleStyleSheet()
TITLE_STYLE = ParagraphStyle("DocTitle", parent=_styles["Title"], textColor=ACCENT, spaceAfter=4)
META_STYLE = ParagraphStyle("DocMeta", parent=_styles["Normal"], textColor=TEXT_MUTED, spaceAfter=18)
H1_STYLE = ParagraphStyle("H1", parent=_styles["Heading1"], textColor=TEXT_DARK, spaceBefore=14, spaceAfter=6)
H2_STYLE = ParagraphStyle("H2", parent=_styles["Heading2"], textColor=TEXT_DARK, spaceBefore=10, spaceAfter=4)
BODY_STYLE = ParagraphStyle("Body", parent=_styles["Normal"], leading=15, spaceAfter=6)


def _doc_buffer(title: str, meeting_title: str, generated_at: datetime) -> tuple[io.BytesIO, SimpleDocTemplate, list]:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=LETTER,
        topMargin=0.75 * inch, bottomMargin=0.75 * inch,
        leftMargin=0.75 * inch, rightMargin=0.75 * inch,
    )
    story = [
        Paragraph(title, TITLE_STYLE),
        Paragraph(f"{meeting_title} — generated {generated_at.strftime('%B %d, %Y')}", META_STYLE),
    ]
    return buffer, doc, story


def _render_markdown_lite(text: str, story: list) -> None:
    """Turns a small Markdown subset into flowables, appended onto `story` in place."""
    lines = text.splitlines()
    bullet_buffer: list[str] = []
    table_buffer: list[list[str]] = []

    def flush_bullets():
        if bullet_buffer:
            story.append(
                ListFlowable(
                    [ListItem(Paragraph(b, BODY_STYLE)) for b in bullet_buffer],
                    bulletType="bullet", start="circle", leftIndent=16,
                )
            )
            bullet_buffer.clear()

    def flush_table():
        if table_buffer:
            t = Table(table_buffer, hAlign="LEFT")
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                ("TEXTCOLOR", (0, 0), (-1, 0), TEXT_DARK),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(t)
            story.append(Spacer(1, 10))
            table_buffer.clear()

    for raw_line in lines:
        line = raw_line.strip()
        if not line:
            flush_bullets()
            flush_table()
            continue

        if line.startswith("# "):
            flush_bullets(); flush_table()
            story.append(Paragraph(line[2:], H1_STYLE))
        elif line.startswith("## "):
            flush_bullets(); flush_table()
            story.append(Paragraph(line[3:], H2_STYLE))
        elif line.startswith(("- ", "* ")):
            flush_table()
            bullet_buffer.append(line[2:])
        elif line.startswith("|"):
            flush_bullets()
            cells = [c.strip() for c in line.strip("|").split("|")]
            if set(cells) <= {"", "-", "--", "---"} or all(set(c) <= {"-", ":"} for c in cells):
                continue  # markdown table separator row (---|---|---)
            table_buffer.append(cells)
        else:
            flush_bullets(); flush_table()
            story.append(Paragraph(line, BODY_STYLE))

    flush_bullets()
    flush_table()


def render_markdown_document(title: str, meeting_title: str, markdown_text: str) -> bytes:
    """For Business Analyst Mode documents (BRD, user stories, risk report, stakeholder summary)."""
    buffer, doc, story = _doc_buffer(title, meeting_title, datetime.utcnow())
    _render_markdown_lite(markdown_text, story)
    doc.build(story)
    return buffer.getvalue()


def render_summary_pdf(meeting) -> bytes:
    buffer, doc, story = _doc_buffer("Meeting Summary", meeting.title, datetime.utcnow())

    if meeting.executive_summary:
        story.append(Paragraph(meeting.executive_summary, BODY_STYLE))

    import json

    sections = [
        ("Key Points", meeting.key_points),
        ("Decisions", meeting.decisions),
        ("Risks", meeting.risks),
        ("Open Questions", meeting.open_questions),
    ]
    for label, raw in sections:
        items = json.loads(raw) if raw else []
        if not items:
            continue
        story.append(Paragraph(label, H2_STYLE))
        story.append(ListFlowable([ListItem(Paragraph(i, BODY_STYLE)) for i in items], bulletType="bullet", leftIndent=16))

    doc.build(story)
    return buffer.getvalue()


def render_action_items_pdf(meeting) -> bytes:
    buffer, doc, story = _doc_buffer("Action Items", meeting.title, datetime.utcnow())

    if not meeting.action_items:
        story.append(Paragraph("No action items were extracted from this meeting.", BODY_STYLE))
    else:
        rows = [["Task", "Owner", "Due", "Priority", "Status"]]
        for ai in meeting.action_items:
            rows.append([
                ai.task,
                ai.owner_name_raw or "—",
                ai.due_date.isoformat() if isinstance(ai.due_date, date) else "—",
                ai.priority.value.capitalize(),
                ai.status.value.replace("_", " ").capitalize(),
            ])
        table = Table(rows, hAlign="LEFT", colWidths=[2.4 * inch, 1.1 * inch, 0.9 * inch, 0.8 * inch, 1 * inch])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(table)

    doc.build(story)
    return buffer.getvalue()


def render_executive_report_pdf(meeting) -> bytes:
    """Combines the summary and action items into a single leadership-facing report."""
    buffer, doc, story = _doc_buffer("Executive Report", meeting.title, datetime.utcnow())

    import json

    if meeting.executive_summary:
        story.append(Paragraph("Overview", H2_STYLE))
        story.append(Paragraph(meeting.executive_summary, BODY_STYLE))

    decisions = json.loads(meeting.decisions) if meeting.decisions else []
    if decisions:
        story.append(Paragraph("Decisions", H2_STYLE))
        story.append(ListFlowable([ListItem(Paragraph(d, BODY_STYLE)) for d in decisions], bulletType="bullet", leftIndent=16))

    risks = json.loads(meeting.risks) if meeting.risks else []
    if risks:
        story.append(Paragraph("Risks", H2_STYLE))
        story.append(ListFlowable([ListItem(Paragraph(r, BODY_STYLE)) for r in risks], bulletType="bullet", leftIndent=16))

    if meeting.action_items:
        story.append(Paragraph("Action Items", H2_STYLE))
        rows = [["Task", "Owner", "Due", "Priority"]]
        for ai in meeting.action_items:
            rows.append([ai.task, ai.owner_name_raw or "—", ai.due_date.isoformat() if ai.due_date else "—", ai.priority.value.capitalize()])
        table = Table(rows, hAlign="LEFT", colWidths=[2.6 * inch, 1.2 * inch, 1 * inch, 1 * inch])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.append(table)

    doc.build(story)
    return buffer.getvalue()
