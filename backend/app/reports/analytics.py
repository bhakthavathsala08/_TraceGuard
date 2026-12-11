"""Assessment serialization, student diagnostic reports, and cohort analytics."""

from __future__ import annotations

import json
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.media.storage import media_to_dict
from app.models.entities import Assessment, MediaRecording, User


def serialize_assessment(
    row: Assessment,
    student: User | None = None,
    recordings: list[MediaRecording] | None = None,
    include_answers_key: bool = True,
) -> dict[str, Any]:
    viva_questions = json.loads(row.viva_questions_json) if row.viva_questions_json else []
    if not include_answers_key and row.status == "pending_viva" and viva_questions:
        sanitized = []
        for q in viva_questions:
            qc = dict(q)
            if qc.get("type") == "input_sensitivity_pinpoint":
                qc["options"] = [{"label": o["label"], "input": o["input"]} for o in qc.get("options", [])]
                qc.pop("correct_option", None)
            elif qc.get("type") == "failure_mode_prediction":
                qc.pop("expected_outcome", None)
            elif qc.get("type") == "why_check":
                qc.pop("expected_concepts", None)
                qc.pop("reference_explanation", None)
            sanitized.append(qc)
        viva_questions = sanitized

    return {
        "id": row.id,
        "student_id": row.student_id,
        "student_name": student.name if student else None,
        "student_uid": student.student_uid if student else None,
        "student_email": student.email if student else None,
        "title": row.title,
        "code": row.code,
        "ast_summary": json.loads(row.ast_summary_json) if row.ast_summary_json else None,
        "selected_mutation": json.loads(row.selected_mutation_json) if row.selected_mutation_json else None,
        "all_mutations": json.loads(row.all_mutations_json) if row.all_mutations_json else [],
        "filtered_mutations": json.loads(row.filtered_mutations_json) if row.filtered_mutations_json else None,
        "original_trace": json.loads(row.original_trace_json) if row.original_trace_json else None,
        "mutated_trace": json.loads(row.mutated_trace_json) if row.mutated_trace_json else None,
        "viva_questions": viva_questions,
        "student_answers": json.loads(row.student_answers_json) if row.student_answers_json else None,
        "answer_modes": json.loads(row.answer_modes_json) if row.answer_modes_json else None,
        "evaluation": json.loads(row.evaluation_json) if row.evaluation_json else None,
        "status": row.status,
        "understanding_result": row.understanding_result,
        "score": row.score,
        "viva_duration_seconds": row.viva_duration_seconds,
        "voice_viva_status": row.voice_viva_status or "not_used",
        "camera_viva_status": row.camera_viva_status or "not_used",
        "camera_consent": bool(row.camera_consent),
        "recording_retention_consent": bool(row.recording_retention_consent),
        "media_recordings": [media_to_dict(r) for r in (recordings or [])],
        "ta_notes": row.ta_notes or "",
        "reviewed_by": row.reviewed_by,
        "created_at": row.created_at,
        "completed_at": row.completed_at,
    }


def build_student_report(db: Session, student_id: int) -> dict[str, Any]:
    student = db.get(User, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    rows = (
        db.query(Assessment)
        .filter(Assessment.student_id == student_id)
        .order_by(Assessment.id.desc())
        .all()
    )
    completed = [r for r in rows if r.status in ("completed", "reviewed")]
    avg_score = round(sum(float(r.score or 0) for r in completed) / len(completed), 1) if completed else 0.0

    concept_perf: dict[str, list[float]] = {}
    items: list[dict[str, Any]] = []
    for r in rows:
        recs = db.query(MediaRecording).filter(MediaRecording.assessment_id == r.id).all()
        items.append(serialize_assessment(r, student, recs, include_answers_key=True))
        mut = json.loads(r.selected_mutation_json) if r.selected_mutation_json else {}
        cat = mut.get("category", "General Python")
        if r.score is not None:
            concept_perf.setdefault(cat, []).append(float(r.score))

    concept_breakdown = [
        {"concept": cat, "avg_score": round(sum(vals) / len(vals), 1), "attempts": len(vals)}
        for cat, vals in concept_perf.items()
    ]

    return {
        "student": {
            "id": student.id,
            "student_uid": student.student_uid,
            "name": student.name,
            "email": student.email,
            "institution": student.institution,
        },
        "summary": {
            "total_assessments": len(rows),
            "completed_vivas": len(completed),
            "pending_vivas": len(rows) - len(completed),
            "average_score": avg_score,
            "verified_count": sum(1 for r in completed if r.understanding_result == "VERIFIED"),
        },
        "concept_performance": concept_breakdown,
        "assessments": items,
    }


def build_cohort_analytics(db: Session) -> dict[str, Any]:
    total_students = db.query(User).filter(User.role == "student").count()
    rows = db.query(Assessment).order_by(Assessment.created_at.asc()).all()

    total_assessments = len(rows)
    completed_list = [r for r in rows if r.status in ("completed", "reviewed")]
    pending_list = [r for r in rows if r.status == "pending_viva"]
    review_needed = [
        r for r in completed_list if r.understanding_result in ("CONCEPT GAP IDENTIFIED", "ORAL SPOT-CHECK RECOMMENDED")
    ]

    status_counts = {
        "VERIFIED": 0,
        "CONCEPT GAP IDENTIFIED": 0,
        "ORAL SPOT-CHECK RECOMMENDED": 0,
    }
    gap_counts: dict[str, int] = {}
    durations: list[int] = []
    score_buckets = {"0-49%": 0, "50-69%": 0, "70-84%": 0, "85-100%": 0}
    trend_map: dict[str, dict[str, Any]] = {}
    concept_perf: dict[str, list[float]] = {}
    modality_usage = {"voice": 0, "text": 0, "camera_enabled": 0}

    for r in completed_list:
        res = r.understanding_result or "CONCEPT GAP IDENTIFIED"
        if res in status_counts:
            status_counts[res] += 1

        ev = json.loads(r.evaluation_json) if r.evaluation_json else {}
        for g in ev.get("concept_gaps", []):
            gap_counts[g] = gap_counts.get(g, 0) + 1

        if r.viva_duration_seconds:
            durations.append(int(r.viva_duration_seconds))

        sc = float(r.score or 0)
        if sc < 50:
            score_buckets["0-49%"] += 1
        elif sc < 70:
            score_buckets["50-69%"] += 1
        elif sc < 85:
            score_buckets["70-84%"] += 1
        else:
            score_buckets["85-100%"] += 1

        mut = json.loads(r.selected_mutation_json) if r.selected_mutation_json else {}
        cat = mut.get("category", "General Python")
        concept_perf.setdefault(cat, []).append(sc)

        modes = json.loads(r.answer_modes_json) if r.answer_modes_json else {}
        used_voice = (r.voice_viva_status in ("transcribed", "recorded")) or any(
            v == "voice" for v in modes.values()
        )
        if used_voice:
            modality_usage["voice"] += 1
        else:
            modality_usage["text"] += 1
        if r.camera_viva_status in ("enabled", "recorded") or r.camera_consent:
            modality_usage["camera_enabled"] += 1

        day = (r.completed_at or r.created_at)[:10]
        if day not in trend_map:
            trend_map[day] = {"date": day, "verified": 0, "flagged": 0, "total": 0}
        trend_map[day]["total"] += 1
        if res == "VERIFIED":
            trend_map[day]["verified"] += 1
        else:
            trend_map[day]["flagged"] += 1

    completion_rate = round((len(completed_list) / total_assessments * 100), 1) if total_assessments else 0.0
    avg_viva_time = round(sum(durations) / len(durations), 1) if durations else 0.0
    avg_score = round(sum(float(r.score or 0) for r in completed_list) / len(completed_list), 1) if completed_list else 0.0

    top_gaps = sorted(
        [{"concept": k, "count": v} for k, v in gap_counts.items()],
        key=lambda x: x["count"],
        reverse=True,
    )

    concept_performance = sorted(
        [
            {"concept": k, "avg_score": round(sum(v) / len(v), 1), "submissions": len(v)}
            for k, v in concept_perf.items()
        ],
        key=lambda x: x["submissions"],
        reverse=True,
    )

    return {
        "kpis": {
            "total_students": total_students,
            "total_assessments": total_assessments,
            "completed_assessments": len(completed_list),
            "pending_assessments": len(pending_list),
            "requiring_review": len(review_needed),
            "completion_rate": completion_rate,
            "avg_viva_seconds": avg_viva_time,
            "avg_score": avg_score,
        },
        "understanding_distribution": status_counts,
        "score_distribution": [{"range": k, "count": v} for k, v in score_buckets.items()],
        "common_concept_gaps": top_gaps,
        "concept_performance": concept_performance,
        "modality_usage": [
            {"mode": "Voice Viva", "count": modality_usage["voice"]},
            {"mode": "Text Viva", "count": modality_usage["text"]},
            {"mode": "Camera Opt-In", "count": modality_usage["camera_enabled"]},
        ],
        "trends": list(trend_map.values()),
    }
