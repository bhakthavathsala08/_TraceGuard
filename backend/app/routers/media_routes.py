"""Private audio & video media upload, streaming, and deletion endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import FileResponse

from app.media import delete_media_record, get_media_record, list_assessment_media, save_media_upload
from app.security.auth import get_current_user

router = APIRouter(prefix="/api/media", tags=["media"])


@router.post("/audio")
async def upload_audio(
    file: UploadFile = File(...),
    assessment_id: int | None = Form(default=None),
    question_id: str = Form(default="q1"),
    duration_seconds: float = Form(default=0.0),
    transcript: str = Form(default=""),
    consent_granted: bool = Form(default=True),
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    record = save_media_upload(
        user=user,
        media_type="audio",
        raw_bytes=raw_bytes,
        mime_type=file.content_type or "audio/webm",
        assessment_id=assessment_id,
        question_id=question_id,
        duration_seconds=duration_seconds,
        transcript=transcript,
        consent_granted=consent_granted,
    )
    return {"recording": record}


@router.post("/video")
async def upload_video(
    file: UploadFile = File(...),
    assessment_id: int | None = Form(default=None),
    question_id: str = Form(default="q1"),
    duration_seconds: float = Form(default=0.0),
    transcript: str = Form(default=""),
    consent_granted: bool = Form(default=True),
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    record = save_media_upload(
        user=user,
        media_type="video",
        raw_bytes=raw_bytes,
        mime_type=file.content_type or "video/webm",
        assessment_id=assessment_id,
        question_id=question_id,
        duration_seconds=duration_seconds,
        transcript=transcript,
        consent_granted=consent_granted,
    )
    return {"recording": record}


@router.get("/assessment/{assessment_id}")
def get_assessment_media_list(assessment_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"recordings": list_assessment_media(assessment_id, user)}


@router.get("/{media_id}")
def download_or_stream_media(media_id: str, user: dict[str, Any] = Depends(get_current_user)) -> FileResponse:
    record, path = get_media_record(media_id, user)
    return FileResponse(path=str(path), media_type=record["mime_type"], filename=f"{media_id}")


@router.delete("/{media_id}")
def delete_media(media_id: str, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    delete_media_record(media_id, user)
    return {"ok": True, "deleted_id": media_id}
