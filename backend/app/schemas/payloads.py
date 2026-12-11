"""Pydantic schemas for TraceGuard 2.0 API endpoints."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["student", "ta"] = "student"
    institution: str = Field(default="Department of Computer Science", max_length=120)


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    institution: str = Field(..., min_length=2, max_length=120)


class AnalyzeCodeRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=35000)
    title: str | None = Field(default="Untitled Python Submission", max_length=150)


class ExecutePlanRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=35000)


class CompareTracesRequest(BaseModel):
    original_trace: dict[str, Any]
    mutated_trace: dict[str, Any]


class TraceRunSummary(BaseModel):
    input_label: str
    input_setup: str = ""
    original_status: str
    original_stdout: str
    original_return: str | None = None
    original_exception: str | None = None
    original_event_count: int = 0
    original_duration_ms: float = 0
    original_events: list[dict[str, Any]] = Field(default_factory=list)
    mutated_status: str
    mutated_stdout: str
    mutated_return: str | None = None
    mutated_exception: str | None = None
    mutated_event_count: int = 0
    mutated_duration_ms: float = 0
    mutated_events: list[dict[str, Any]] = Field(default_factory=list)


class MutationWithTraces(BaseModel):
    mutation: dict[str, Any]
    runs: list[TraceRunSummary]


class FilterAndGenerateVivaRequest(BaseModel):
    title: str = Field(default="Python Submission", max_length=150)
    code: str = Field(..., min_length=1)
    ast_summary: dict[str, Any]
    all_mutations: list[dict[str, Any]]
    mutation_traces: list[MutationWithTraces]


class SubmitVivaAnswersRequest(BaseModel):
    q1: str = Field(default="")
    q2: str = Field(default="")
    q3: str = Field(default="")
    duration_seconds: int = Field(default=0, ge=0, le=3600)
    answer_modes: dict[str, Literal["text", "voice"]] = Field(default_factory=lambda: {"q1": "text", "q2": "text", "q3": "text"})
    voice_viva_status: Literal["not_used", "transcribed", "recorded", "deleted"] = "not_used"
    camera_viva_status: Literal["not_used", "enabled", "recorded", "denied", "deleted"] = "not_used"
    camera_consent: bool = False
    recording_retention_consent: bool = False


class VivaAnswerSingleRequest(BaseModel):
    assessment_id: int
    question_id: Literal["q1", "q2", "q3"]
    answer: str = Field(default="")
    mode: Literal["text", "voice"] = "text"


class VivaEvaluateRequest(BaseModel):
    assessment_id: int
    q1: str | None = None
    q2: str | None = None
    q3: str | None = None
    duration_seconds: int = Field(default=0, ge=0, le=3600)
    answer_modes: dict[str, Literal["text", "voice"]] | None = None
    voice_viva_status: Literal["not_used", "transcribed", "recorded", "deleted"] | None = None
    camera_viva_status: Literal["not_used", "enabled", "recorded", "denied", "deleted"] | None = None
    camera_consent: bool = False
    recording_retention_consent: bool = False


class TAReviewUpdateRequest(BaseModel):
    understanding_result: Literal[
        "VERIFIED",
        "CONCEPT GAP IDENTIFIED",
        "ORAL SPOT-CHECK RECOMMENDED",
    ]
    ta_notes: str = Field(default="", max_length=2000)
