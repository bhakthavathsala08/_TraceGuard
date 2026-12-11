"""Student & Assessment reports, TA review controls, and cohort analytics endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import db_session
from app.models.entities import Assessment, MediaRecording, User
from app.reports.analytics import build_cohort_analytics, build_student_report, serialize_assessment
from app.schemas.payloads import TAReviewUpdateRequest
from app.security.auth import get_current_user, require_ta

router = APIRouter(tags=["reports"])


@router.get("/api/reports/student/{student_id}")
def get_student_report(student_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if user["role"] != "ta" and user["id"] != student_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    with db_session() as db:
        return build_student_report(db, student_id)


@router.get("/api/reports/assessment/{assessment_id}")
def get_assessment_report(assessment_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as db:
        assm = db.get(Assessment, assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        if user["role"] != "ta" and assm.student_id != user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        student = db.get(User, assm.student_id)
        recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == assm.id).all()
        return {
            "report": serialize_assessment(
                assm,
                student,
                recs,
                include_answers_key=(user["role"] == "ta" or assm.status != "pending_viva"),
            )
        }


@router.get("/api/analytics")
def get_analytics(ta_user: dict[str, Any] = Depends(require_ta)) -> dict[str, Any]:
    with db_session() as db:
        return build_cohort_analytics(db)


@router.get("/api/ta/analytics")
def legacy_ta_analytics(ta_user: dict[str, Any] = Depends(require_ta)) -> dict[str, Any]:
    with db_session() as db:
        return build_cohort_analytics(db)


@router.patch("/api/ta/assessments/{assessment_id}/review")
def ta_review_assessment(
    assessment_id: int,
    req: TAReviewUpdateRequest,
    ta_user: dict[str, Any] = Depends(require_ta),
) -> dict[str, Any]:
    with db_session() as db:
        assm = db.get(Assessment, assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        assm.understanding_result = req.understanding_result
        assm.ta_notes = req.ta_notes
        assm.status = "reviewed"
        assm.reviewed_by = ta_user["id"]
        db.flush()
        student = db.get(User, assm.student_id)
        recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == assm.id).all()
        return {"assessment": serialize_assessment(assm, student, recs, include_answers_key=True)}
