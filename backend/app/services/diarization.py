"""
Speaker diarization: assigning "who spoke when" to transcript segments.

Faster-Whisper transcribes but does NOT diarize — that's a separate
problem (typically solved with pyannote.audio, which needs a Hugging
Face auth token and a model download). To keep this phase runnable
without extra credentials, `assign_speakers_heuristic` below is an MVP:
it starts a new "speaker turn" whenever the gap between two segments
exceeds a pause threshold, cycling through generic labels.

This is intentionally NOT real diarization — it won't distinguish two
people who both talk without pausing. It exists so the rest of the
pipeline (summaries, action-item attribution) has a `speaker` field to
work with today. Swap `assign_speakers_heuristic` for a call into
pyannote.audio's `Pipeline` (see the docstring below) once a
HUGGINGFACE_TOKEN is available — every downstream consumer only reads
`segment["speaker"]`, so nothing else needs to change.

    # Real diarization, once you have a HF token:
    # from pyannote.audio import Pipeline
    # pipeline = Pipeline.from_pretrained(
    #     "pyannote/speaker-diarization-3.1", use_auth_token=HF_TOKEN
    # )
    # diarization = pipeline(audio_path)
    # for turn, _, speaker in diarization.itertracks(yield_label=True):
    #     ...map turn.start/turn.end onto whisper segments...
"""
from typing import TypedDict

PAUSE_THRESHOLD_SECONDS = 2.5


class TranscriptSegment(TypedDict):
    speaker: str
    start: float
    end: float
    text: str


def assign_speakers_heuristic(raw_segments: list[dict]) -> list[TranscriptSegment]:
    """
    raw_segments: Faster-Whisper segment objects/dicts with start/end/text.
    Returns segments annotated with a placeholder `speaker` label.
    """
    segments: list[TranscriptSegment] = []
    speaker_index = 0
    prev_end = None

    for seg in raw_segments:
        start, end, text = seg["start"], seg["end"], seg["text"].strip()
        if not text:
            continue

        if prev_end is not None and (start - prev_end) > PAUSE_THRESHOLD_SECONDS:
            speaker_index += 1

        segments.append(
            TranscriptSegment(
                speaker=f"Speaker {(speaker_index % 6) + 1}",
                start=round(start, 2),
                end=round(end, 2),
                text=text,
            )
        )
        prev_end = end

    return segments
