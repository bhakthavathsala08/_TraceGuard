"""Private, consent-aware audio/video media storage and optional WAV transcription helper."""

from __future__ import annotations

from datetime import datetime, timezone
import os
from pathlib import Path
import secrets
from typing import Any

from fastapi import HTTPException, status

from app.database import db_session
from app.models.entities import Assessment, MediaRecording


def get_media_storage_dir() -> Path:
    base = Path(
        os.environ.get(
            "TRACEGUARD_MEDIA_DIR",
            Path(__file__).resolve().parent.parent.parent / "media_storage",
        )
    )
    base.mkdir(parents=True, exist_ok=True)
    return base


def _ext_from_mime(mime_type: str, media_type: str) -> str:
    m = (mime_type or "").lower()
    if "wav" in m:
        return ".wav"
    if "mp4" in m:
        return ".mp4"
    if "ogg" in m:
        return ".ogg"
    if "mpeg" in m or "mp3" in m:
        return ".mp3"
    return ".webm" if media_type in ("audio", "video") else ".bin"


def transcribe_wav_optional(file_path: Path) -> dict[str, str]:
    """
    Attempt optional offline/external transcription when a PCM WAV file is uploaded.
    Never fails the upload if speech recognition engine is unavailable offline.
    """
    if file_path.suffix.lower() != ".wav":
        return {"transcript": "", "engine": "browser-or-manual"}
    try:
        import speech_recognition as sr  # type: ignore

        recognizer = sr.Recognizer()
        with sr.AudioFile(str(file_path)) as source:
            audio_data = recognizer.record(source)
        # Only attempt Sphinx offline if installed; avoid unsolicited network calls unless configured
        if hasattr(recognizer, "recognize_sphinx"):
            try:
                text = recognizer.recognize_sphinx(audio_data)
                return {"transcript": text.strip(), "engine": "pocketsphinx-offline"}
            except Exception:
                pass
    except Exception:
        pass
    return {"transcript": "", "engine": "browser-or-manual"}


def media_to_dict(m: MediaRecording) -> dict[str, Any]:
    return {
        "id": m.id,
        "assessment_id": m.assessment_id,
        "student_id": m.student_id,
        "question_id": m.question_id,
        "media_type": m.media_type,
        "mime_type": m.mime_type,
        "file_size_bytes": m.file_size_bytes,
        "duration_seconds": m.duration_seconds,
        "transcript": m.transcript,
        "consent_granted": bool(m.consent_granted),
        "retention_policy": m.retention_policy,
        "created_at": m.created_at,
        "stream_url": f"/api/media/{m.id}",
    }


def save_media_upload(
    *,
    user: dict[str, Any],
    media_type: str,
    raw_bytes: bytes,
    mime_type: str,
    assessment_id: int | None,
    question_id: str,
    duration_seconds: float,
    transcript: str,
    consent_granted: bool,
) -> dict[str, Any]:
    if not consent_granted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit recording consent is required before storing audio or video.",
        )

    max_bytes = 25 * 1024 * 1024  # 25 MB prototype cap
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded media file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Media upload exceeds 25 MB limit.")

    media_id = f"med_{secrets.token_hex(12)}"
    ext = _ext_from_mime(mime_type, media_type)
    storage_dir = get_media_storage_dir()
    dest_path = storage_dir / f"{media_id}{ext}"
    dest_path.write_bytes(raw_bytes)

    final_transcript = (transcript or "").strip()
    transcript_engine = "browser-speech-or-manual"
    if not final_transcript and ext == ".wav":
        res = transcribe_wav_optional(dest_path)
        final_transcript = res["transcript"]
        transcript_engine = res["engine"]

    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as db:
        if assessment_id is not None:
            assm = db.get(Assessment, assessment_id)
            if assm is None:
                dest_path.unlink(missing_ok=True)
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
            if user["role"] != "ta" and assm.student_id != user["id"]:
                dest_path.unlink(missing_ok=True)
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied for this assessment")
            if media_type == "audio":
                assm.voice_viva_status = "recorded"
            elif media_type == "video":
                assm.camera_viva_status = "recorded"
                assm.camera_consent = 1
            assm.recording_retention_consent = 1

        rec = MediaRecording(
            id=media_id,
            assessment_id=assessment_id,
            student_id=user["id"],
            question_id=question_id or "q1",
            media_type=media_type,
            mime_type=mime_type or ("audio/webm" if media_type == "audio" else "video/webm"),
            file_path=str(dest_path),
            file_size_bytes=len(raw_bytes),
            duration_seconds=max(0.0, float(duration_seconds or 0.0)),
            transcript=final_transcript,
            consent_granted=1,
            retention_policy="Retained only with student consent for TA diagnostic review; student may delete anytime.",
            created_at=now_iso,
        )
        db.add(rec)
        db.flush()
        payload = media_to_dict(rec)
        payload["transcription_engine"] = transcript_engine
        return payload


def get_media_record(media_id: str, user: dict[str, Any]) -> tuple[dict[str, Any], Path]:
    with db_session() as db:
        rec = db.get(MediaRecording, media_id)
        if rec is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recording not found")
        if user["role"] != "ta" and rec.student_id != user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unauthorized access to private student recording")
        return media_to_dict(rec), Path(rec.file_path)


def list_assessment_media(assessment_id: int, user: dict[str, Any]) -> list[dict[str, Any]]:
    with db_session() as db:
        assm = db.get(Assessment, assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        if user["role"] != "ta" and assm.student_id != user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        rows = (
            db.query(MediaRecording)
            .filter(MediaRecording.assessment_id == assessment_id)
            .order_by(MediaRecording.created_at.asc())
            .all()
        )
        return [media_to_dict(r) for r in rows]


def delete_media_record(media_id: str, user: dict[str, Any]) -> None:
    with db_session() as db:
        rec = db.get(MediaRecording, media_id)
        if rec is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recording not found")
        if user["role"] != "ta" and rec.student_id != user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unauthorized deletion attempt")
        file_path = Path(rec.file_path)
        assessment_id = rec.assessment_id
        media_type = rec.media_type
        db.delete(rec)
        db.flush()

        if assessment_id is not None:
            remaining_same = (
                db.query(MediaRecording)
                .filter(MediaRecording.assessment_id == assessment_id, MediaRecording.media_type == media_type)
                .count()
            )
            assm = db.get(Assessment, assessment_id)
            if assm and remaining_same == 0:
                if media_type == "audio":
                    assm.voice_viva_status = "deleted"
                elif media_type == "video":
                    assm.camera_viva_status = "deleted"

        file_path.unlink(missing_ok=True)
