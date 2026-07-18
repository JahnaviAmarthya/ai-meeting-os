"""
Speech-to-text via Faster-Whisper. The model is loaded once per process
(module-level singleton) since loading it per-request would be far too
slow — CTranslate2 model init is the expensive part, inference is fast.
"""
from functools import lru_cache
from pathlib import Path

from app.core.config import settings
from app.services.diarization import TranscriptSegment, assign_speakers_heuristic


@lru_cache
def _get_model():
    """
    Lazily imports and loads faster-whisper's WhisperModel. Imported
    lazily (not at module top) so the rest of the app — and its test
    suite — doesn't require the model weights to be downloadable just
    to boot the API.
    """
    from faster_whisper import WhisperModel

    return WhisperModel(settings.WHISPER_MODEL_SIZE, device="cpu", compute_type="int8")


class TranscriptionResult:
    def __init__(self, raw_text: str, segments: list[TranscriptSegment], language: str | None, duration: float):
        self.raw_text = raw_text
        self.segments = segments
        self.language = language
        self.duration = duration


def transcribe_audio(file_path: Path) -> TranscriptionResult:
    model = _get_model()

    whisper_segments, info = model.transcribe(str(file_path), beam_size=5, vad_filter=True)

    raw_segments = [{"start": s.start, "end": s.end, "text": s.text} for s in whisper_segments]
    diarized = assign_speakers_heuristic(raw_segments)
    raw_text = " ".join(s["text"] for s in diarized).strip()

    return TranscriptionResult(
        raw_text=raw_text,
        segments=diarized,
        language=info.language,
        duration=info.duration,
    )
