"""Viva creation, answer recording, evaluation, and assessment lifecycle routes."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import db_session
from app.models.entities import Assessment, MediaRecording, Notification, User
from app.reports.analytics import serialize_assessment
from app.schemas.payloads import (
    FilterAndGenerateVivaRequest,
    SubmitVivaAnswersRequest,
    VivaAnswerSingleRequest,
    VivaEvaluateRequest,
)
from app.security.auth import get_current_user
from app.viva import evaluate_viva_answers, filter_mutations, generate_viva_questions

router = APIRouter(tags=["viva"])


def _sanitize_public_questions(viva_questions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    public_questions = []
    for q in viva_questions:
        qc = dict(q)
        if qc["type"] == "input_sensitivity_pinpoint":
            qc["options"] = [{"label": o["label"], "input": o["input"]} for o in qc.get("options", [])]
            qc.pop("correct_option", None)
        elif qc["type"] == "failure_mode_prediction":
            qc.pop("expected_outcome", None)
        elif qc["type"] == "why_check":
            qc.pop("expected_concepts", None)
            qc.pop("reference_explanation", None)
        public_questions.append(qc)
    return public_questions


def _create_viva_impl(req: FilterAndGenerateVivaRequest, user: dict[str, Any]) -> dict[str, Any]:
    if not req.mutation_traces:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Execution trace data from the isolated worker is required before generating a viva.",
        )

    filtered = filter_mutations(req.mutation_traces)
    meaningful = filtered["meaningful_mutations"]
    discarded = filtered["discarded_mutations"]

    if not meaningful:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No meaningful behavioral divergence was detected across the traced mutations. Try adding conditional logic, loops, or helper functions.",
        )

    selected = meaningful[0]
    viva_questions = generate_viva_questions(selected)

    primary_trace_pair = None
    for mt in req.mutation_traces:
        if mt.mutation.get("id") == selected.get("id") and mt.runs:
            div_input_labels = {d["input_label"] for d in selected.get("divergent_runs", [])}
            primary_trace_pair = next((r for r in mt.runs if r.input_label in div_input_labels), mt.runs[0])
            break

    orig_trace_payload = (
        {
            "input_label": primary_trace_pair.input_label,
            "status": primary_trace_pair.original_status,
            "stdout": primary_trace_pair.original_stdout,
            "return_value": primary_trace_pair.original_return,
            "exception": primary_trace_pair.original_exception,
            "event_count": primary_trace_pair.original_event_count,
            "duration_ms": primary_trace_pair.original_duration_ms,
            "events": primary_trace_pair.original_events,
        }
        if primary_trace_pair
        else {"status": "completed", "stdout": "", "events": [], "event_count": 0}
    )

    mut_trace_payload = (
        {
            "input_label": primary_trace_pair.input_label,
            "status": primary_trace_pair.mutated_status,
            "stdout": primary_trace_pair.mutated_stdout,
            "return_value": primary_trace_pair.mutated_return,
            "exception": primary_trace_pair.mutated_exception,
            "event_count": primary_trace_pair.mutated_event_count,
            "duration_ms": primary_trace_pair.mutated_duration_ms,
            "events": primary_trace_pair.mutated_events,
        }
        if primary_trace_pair
        else {"status": "completed", "stdout": "", "events": [], "event_count": 0}
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as db:
        assm = Assessment(
            student_id=user["id"],
            title=req.title,
            code=req.code,
            ast_summary_json=json.dumps(req.ast_summary),
            selected_mutation_json=json.dumps(selected),
            all_mutations_json=json.dumps(req.all_mutations),
            filtered_mutations_json=json.dumps(filtered),
            original_trace_json=json.dumps(orig_trace_payload),
            mutated_trace_json=json.dumps(mut_trace_payload),
            viva_questions_json=json.dumps(viva_questions),
            status="pending_viva",
            created_at=now_iso,
        )
        db.add(assm)
        db.flush()
        assessment_id = assm.id

    return {
        "assessment_id": assessment_id,
        "selected_mutation": selected,
        "meaningful_mutations": meaningful,
        "discarded_mutations": discarded,
        "original_trace": orig_trace_payload,
        "mutated_trace": mut_trace_payload,
        "viva_questions": _sanitize_public_questions(viva_questions),
    }


@router.post("/api/viva/create")
def create_viva(req: FilterAndGenerateVivaRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return _create_viva_impl(req, user)


@router.post("/api/analysis/viva/generate")
def legacy_generate_viva(req: FilterAndGenerateVivaRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return _create_viva_impl(req, user)


@router.post("/api/viva/answer")
def save_single_viva_answer(req: VivaAnswerSingleRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Persist an individual question answer (text or voice transcript) before final evaluation."""
    with db_session() as db:
        assm = db.get(Assessment, req.assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        if assm.student_id != user["id"] and user["role"] != "ta":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        answers = json.loads(assm.student_answers_json) if assm.student_answers_json else {"q1": "", "q2": "", "q3": ""}
        modes = json.loads(assm.answer_modes_json) if assm.answer_modes_json else {"q1": "text", "q2": "text", "q3": "text"}
        answers[req.question_id] = req.answer
        modes[req.question_id] = req.mode
        assm.student_answers_json = json.dumps(answers)
        assm.answer_modes_json = json.dumps(modes)
        if req.mode == "voice" and (assm.voice_viva_status or "not_used") == "not_used":
            assm.voice_viva_status = "transcribed"

    return {"ok": True, "assessment_id": req.assessment_id, "question_id": req.question_id, "mode": req.mode}


def _finalize_evaluation(
    assessment_id: int,
    q1: str | None,
    q2: str | None,
    q3: str | None,
    duration_seconds: int,
    answer_modes: dict[str, str] | None,
    voice_viva_status: str | None,
    camera_viva_status: str | None,
    camera_consent: bool,
    recording_retention_consent: bool,
    user: dict[str, Any],
) -> dict[str, Any]:
    with db_session() as db:
        assm = db.get(Assessment, assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        if assm.student_id != user["id"] and user["role"] != "ta":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        viva_questions = json.loads(assm.viva_questions_json)
        selected_mutation = json.loads(assm.selected_mutation_json)
        existing_answers = json.loads(assm.student_answers_json) if assm.student_answers_json else {"q1": "", "q2": "", "q3": ""}
        existing_modes = json.loads(assm.answer_modes_json) if assm.answer_modes_json else {"q1": "text", "q2": "text", "q3": "text"}

        answers_payload = {
            "q1": q1 if q1 is not None else existing_answers.get("q1", ""),
            "q2": q2 if q2 is not None else existing_answers.get("q2", ""),
            "q3": q3 if q3 is not None else existing_answers.get("q3", ""),
        }
        modes_payload = answer_modes or existing_modes

        evaluation = evaluate_viva_answers(viva_questions, selected_mutation, answers_payload, modes_payload)
        now_iso = datetime.now(timezone.utc).isoformat()

        assm.student_answers_json = json.dumps(answers_payload)
        assm.answer_modes_json = json.dumps(modes_payload)
        assm.evaluation_json = json.dumps(evaluation)
        assm.status = "completed"
        assm.understanding_result = evaluation["overall_status"]
        assm.score = evaluation["score"]
        assm.viva_duration_seconds = duration_seconds
        assm.completed_at = now_iso

        if voice_viva_status:
            if assm.voice_viva_status != "recorded":
                assm.voice_viva_status = voice_viva_status
        elif any(m == "voice" for m in modes_payload.values()) and assm.voice_viva_status == "not_used":
            assm.voice_viva_status = "transcribed"

        if camera_viva_status and assm.camera_viva_status != "recorded":
            assm.camera_viva_status = camera_viva_status
        assm.camera_consent = 1 if (camera_consent or assm.camera_consent) else 0
        assm.recording_retention_consent = 1 if (recording_retention_consent or assm.recording_retention_consent) else 0

        db.add(
            Notification(
                user_id=assm.student_id,
                title=f"Viva Completed: {evaluation['overall_status']}",
                message=f"{assm.title} scored {evaluation['score']}% ({evaluation['overall_status']}).",
                kind="success" if evaluation["overall_status"] == "VERIFIED" else "warning",
                is_read=0,
                created_at=now_iso,
            )
        )
        for ta in db.query(User).filter(User.role == "ta").all():
            db.add(
                Notification(
                    user_id=ta.id,
                    title=f"New Submission: {user['name']}",
                    message=f"{assm.title} — {evaluation['overall_status']} ({evaluation['score']}%)",
                    kind="warning" if evaluation["overall_status"] != "VERIFIED" else "info",
                    is_read=0,
                    created_at=now_iso,
                )
            )

        db.flush()
        student = db.get(User, assm.student_id)
        recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == assm.id).all()
        return {"assessment": serialize_assessment(assm, student, recs, include_answers_key=True)}


@router.post("/api/viva/evaluate")
def evaluate_viva_endpoint(req: VivaEvaluateRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return _finalize_evaluation(
        req.assessment_id,
        req.q1,
        req.q2,
        req.q3,
        req.duration_seconds,
        req.answer_modes,
        req.voice_viva_status,
        req.camera_viva_status,
        req.camera_consent,
        req.recording_retention_consent,
        user,
    )


@router.post("/api/assessments/{assessment_id}/submit")
def submit_viva_answers(
    assessment_id: int,
    req: SubmitVivaAnswersRequest,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    return _finalize_evaluation(
        assessment_id,
        req.q1,
        req.q2,
        req.q3,
        req.duration_seconds,
        req.answer_modes,
        req.voice_viva_status,
        req.camera_viva_status,
        req.camera_consent,
        req.recording_retention_consent,
        user,
    )


def _get_assessment_impl(assessment_id: int, user: dict[str, Any]) -> dict[str, Any]:
    with db_session() as db:
        assm = db.get(Assessment, assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        if user["role"] != "ta" and assm.student_id != user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        student = db.get(User, assm.student_id)
        recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == assm.id).all()
        return {
            "assessment": serialize_assessment(
                assm,
                student,
                recs,
                include_answers_key=(user["role"] == "ta" or assm.status != "pending_viva"),
            )
        }


@router.get("/api/viva/{assessment_id}")
def get_viva_by_id(assessment_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return _get_assessment_impl(assessment_id, user)


@router.get("/api/assessments/{assessment_id}")
def get_assessment(assessment_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return _get_assessment_impl(assessment_id, user)


@router.get("/api/assessments")
def list_assessments(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as db:
        q = db.query(Assessment)
        if user["role"] != "ta":
            q = q.filter(Assessment.student_id == user["id"])
        rows = q.order_by(Assessment.id.desc()).all()
        items = []
        for r in rows:
            student = db.get(User, r.student_id)
            recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == r.id).all()
            items.append(serialize_assessment(r, student, recs, include_answers_key=(user["role"] == "ta")))
        return {"assessments": items}


@router.delete("/api/assessments/{assessment_id}")
def delete_assessment(assessment_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as db:
        assm = db.get(Assessment, assessment_id)
        if assm is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
        if user["role"] != "ta" and assm.student_id != user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        # Clean up associated media files from disk as well
        recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == assessment_id).all()
        for rec in recs:
            from pathlib import Path
            Path(rec.file_path).unlink(missing_ok=True)
        db.delete(assm)
    return {"ok": True}
