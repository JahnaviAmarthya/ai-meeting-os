"""
Business Analyst Mode: turns a meeting transcript into the kind of
documents a business analyst would normally write by hand — a BRD,
user stories with acceptance criteria, a risk report, or a stakeholder
summary. Each prompt asks for clean Markdown (not JSON) since these
are meant to be read as documents, not parsed as data.
"""
from app.models.document import DocumentType
from app.services.llm import get_model

BRD_PROMPT = """You are a business analyst. Using the meeting transcript below, write a \
Business Requirement Document in clean Markdown with these sections: Purpose, Background, \
Business Objectives, Scope (In Scope / Out of Scope), Functional Requirements (numbered), \
Assumptions, and Constraints. Only include what's supported by the transcript — do not invent \
requirements that weren't discussed.

Transcript:
\"\"\"
{transcript}
\"\"\"
"""

USER_STORIES_PROMPT = """You are a business analyst. Using the meeting transcript below, write \
user stories in the format "As a [role], I want [goal], so that [benefit]", each followed by \
2-4 bullet-point Acceptance Criteria. Group related stories under a Markdown heading per feature \
area discussed. Only include stories grounded in what was actually discussed.

Transcript:
\"\"\"
{transcript}
\"\"\"
"""

RISK_REPORT_PROMPT = """You are a business analyst. Using the meeting transcript below, write a \
Risk Report in Markdown: a table with columns Risk, Likelihood (Low/Medium/High), Impact \
(Low/Medium/High), and Mitigation. Only include risks that were actually raised or are clearly \
implied by what was discussed — do not invent generic project risks.

Transcript:
\"\"\"
{transcript}
\"\"\"
"""

STAKEHOLDER_SUMMARY_PROMPT = """You are a business analyst. Using the meeting transcript below, \
write a one-page Stakeholder Summary in Markdown covering: What Was Discussed, Decisions Made, \
Impact on Stakeholders, and Next Steps. Write for someone who did not attend the meeting.

Transcript:
\"\"\"
{transcript}
\"\"\"
"""

PROMPTS: dict[DocumentType, str] = {
    DocumentType.BRD: BRD_PROMPT,
    DocumentType.USER_STORIES: USER_STORIES_PROMPT,
    DocumentType.RISK_REPORT: RISK_REPORT_PROMPT,
    DocumentType.STAKEHOLDER_SUMMARY: STAKEHOLDER_SUMMARY_PROMPT,
}


def generate_document(doc_type: DocumentType, transcript_text: str) -> str:
    if doc_type not in PROMPTS:
        raise ValueError(f"No Business Analyst Mode prompt configured for {doc_type}")

    model = get_model()
    prompt = PROMPTS[doc_type].format(transcript=transcript_text)
    response = model.generate_content(prompt)
    return response.text.strip()
