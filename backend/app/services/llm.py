"""
Wraps the Gemini API for the three LLM-driven jobs in this app:
summarization, structured action-item extraction, and RAG answer
generation. Imported lazily inside functions (not at module load) so
the app boots and tests run without `google-generativeai` needing a
live API key or network access.

All prompts ask Gemini for JSON and are parsed defensively — a
malformed response degrades to an empty/fallback result rather than
crashing the pipeline, since one bad LLM response shouldn't fail an
entire meeting's processing.
"""
import json
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

SUMMARY_PROMPT = """You are analyzing a meeting transcript. Respond with ONLY valid JSON (no markdown \
fences, no commentary) matching this exact shape:

{{
  "executive_summary": "2-4 sentence high-level summary",
  "key_points": ["short bullet", "..."],
  "decisions": ["short bullet", "..."],
  "risks": ["short bullet", "..."],
  "open_questions": ["short bullet", "..."]
}}

Use an empty list for any category with nothing relevant. Do not invent content not present \
in the transcript.

Transcript:
\"\"\"
{transcript}
\"\"\"
"""

ACTION_ITEMS_PROMPT = """You are extracting action items from a meeting transcript. Respond with ONLY \
valid JSON (no markdown fences, no commentary): a JSON array where each item matches:

{{
  "task": "what needs to be done, phrased as an imperative",
  "owner_name": "the person's name as stated, or null if unclear",
  "due_date": "YYYY-MM-DD if a concrete date/day can be inferred, else null",
  "priority": "low" | "medium" | "high",
  "dependencies": ["short description of any blocking task or item"]
}}

Only include items that are genuine commitments or assigned tasks — not general discussion. \
Return [] if there are none.

Transcript:
\"\"\"
{transcript}
\"\"\"
"""

COPILOT_PROMPT = """You are a meeting copilot. Answer the user's question using ONLY the meeting \
excerpts below. If the excerpts don't contain the answer, say so plainly rather than guessing. \
Cite which meeting each fact comes from by title when relevant. Keep the answer concise.

Meeting excerpts:
{context}

Question: {question}
"""


def _get_model():
    import google.generativeai as genai

    genai.configure(api_key=settings.GEMINI_API_KEY)
    return genai.GenerativeModel("gemini-1.5-flash")


# Public alias — other services (e.g. business_analyst.py) that need direct model access
# for non-JSON prompts use this rather than reaching into the private helper.
get_model = _get_model


def _extract_json(raw_text: str):
    """Strips markdown code fences if present, then parses JSON."""
    text = raw_text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return json.loads(text.strip())


def generate_summary(transcript_text: str) -> dict:
    model = _get_model()
    response = model.generate_content(SUMMARY_PROMPT.format(transcript=transcript_text))
    try:
        data = _extract_json(response.text)
        return {
            "executive_summary": data.get("executive_summary", ""),
            "key_points": data.get("key_points", []),
            "decisions": data.get("decisions", []),
            "risks": data.get("risks", []),
            "open_questions": data.get("open_questions", []),
        }
    except (json.JSONDecodeError, AttributeError, IndexError):
        logger.exception("Failed to parse Gemini summary response")
        return {"executive_summary": "", "key_points": [], "decisions": [], "risks": [], "open_questions": []}


def extract_action_items(transcript_text: str) -> list[dict]:
    model = _get_model()
    response = model.generate_content(ACTION_ITEMS_PROMPT.format(transcript=transcript_text))
    try:
        items = _extract_json(response.text)
        return items if isinstance(items, list) else []
    except (json.JSONDecodeError, AttributeError, IndexError):
        logger.exception("Failed to parse Gemini action-item response")
        return []


def answer_with_context(question: str, context: str) -> str:
    model = _get_model()
    response = model.generate_content(COPILOT_PROMPT.format(context=context, question=question))
    return response.text.strip()
