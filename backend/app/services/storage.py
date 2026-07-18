"""
File storage for uploaded meeting recordings.

Local-disk implementation for development. To move to S3/GCS in production,
replace the body of `save_upload` / `get_local_path` / `delete_file` with
the equivalent cloud-storage calls — every caller only depends on this
module's function signatures, not on the filesystem.
"""
import shutil
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_EXTENSIONS = {
    ".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg",   # audio
    ".mp4", ".mov", ".mkv", ".webm", ".avi",           # video
}


def _upload_root() -> Path:
    root = Path(settings.UPLOAD_DIR)
    root.mkdir(parents=True, exist_ok=True)
    return root


def validate_upload(file: UploadFile) -> str:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )
    return ext


def save_upload(meeting_id: uuid.UUID, file: UploadFile, ext: str) -> str:
    """Streams the upload to disk in chunks (never loads the whole file into memory).
    Returns a storage-relative URL to persist on the Meeting record."""
    dest_dir = _upload_root() / str(meeting_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / f"source{ext}"

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    written = 0
    with dest_path.open("wb") as out:
        while chunk := file.file.read(1024 * 1024):
            written += len(chunk)
            if written > max_bytes:
                out.close()
                dest_path.unlink(missing_ok=True)
                raise HTTPException(
                    status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    f"File exceeds the {settings.MAX_UPLOAD_MB}MB upload limit.",
                )
            out.write(chunk)

    return f"local://{meeting_id}/source{ext}"


def get_local_path(file_url: str) -> Path:
    """Resolves a stored `local://...` URL back to a filesystem path."""
    if not file_url.startswith("local://"):
        raise ValueError(f"Unsupported storage URL scheme: {file_url}")
    relative = file_url.removeprefix("local://")
    return _upload_root() / relative


def save_text(meeting_id: uuid.UUID, filename: str, content: str) -> str:
    """Persists generated document text (BRDs, user stories, etc.) alongside the meeting's
    other files. Returns a `local://` URL, same scheme as `save_upload`."""
    dest_dir = _upload_root() / str(meeting_id) / "documents"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / filename
    dest_path.write_text(content, encoding="utf-8")
    return f"local://{meeting_id}/documents/{filename}"


def save_binary(meeting_id: uuid.UUID, filename: str, data: bytes) -> str:
    """Same as save_text but for binary output (PDFs)."""
    dest_dir = _upload_root() / str(meeting_id) / "documents"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / filename
    dest_path.write_bytes(data)
    return f"local://{meeting_id}/documents/{filename}"


def get_text_content(file_url: str) -> str:
    return get_local_path(file_url).read_text(encoding="utf-8")


def get_binary_content(file_url: str) -> bytes:
    return get_local_path(file_url).read_bytes()


def delete_file(file_url: str) -> None:
    try:
        path = get_local_path(file_url)
        if path.exists():
            shutil.rmtree(path.parent, ignore_errors=True)
    except ValueError:
        pass
