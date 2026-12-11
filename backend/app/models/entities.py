"""SQLAlchemy ORM models for TraceGuard 2.0."""

from __future__ import annotations

from sqlalchemy import ForeignKey, Integer, Float, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_uid: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    institution: Mapped[str] = mapped_column(String(150), default="Department of Computer Science")
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    assessments: Mapped[list["Assessment"]] = relationship(
        "Assessment",
        back_populates="student",
        foreign_keys="Assessment.student_id",
        cascade="all, delete-orphan",
    )
    notifications: Mapped[list["Notification"]] = relationship(
        "Notification",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    media_recordings: Mapped[list["MediaRecording"]] = relationship(
        "MediaRecording",
        back_populates="student",
        cascade="all, delete-orphan",
    )


class Assessment(Base):
    __tablename__ = "assessments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    ast_summary_json: Mapped[str] = mapped_column(Text, nullable=False)
    selected_mutation_json: Mapped[str] = mapped_column(Text, nullable=False)
    all_mutations_json: Mapped[str] = mapped_column(Text, nullable=False)
    filtered_mutations_json: Mapped[str] = mapped_column(Text, nullable=False)
    original_trace_json: Mapped[str] = mapped_column(Text, nullable=False)
    mutated_trace_json: Mapped[str] = mapped_column(Text, nullable=False)
    viva_questions_json: Mapped[str] = mapped_column(Text, nullable=False)
    student_answers_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    answer_modes_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    evaluation_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending_viva")
    understanding_result: Mapped[str | None] = mapped_column(String(64), nullable=True)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    viva_duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    voice_viva_status: Mapped[str] = mapped_column(String(32), default="not_used")
    camera_viva_status: Mapped[str] = mapped_column(String(32), default="not_used")
    camera_consent: Mapped[int] = mapped_column(Integer, default=0)
    recording_retention_consent: Mapped[int] = mapped_column(Integer, default=0)
    ta_notes: Mapped[str] = mapped_column(Text, default="")
    reviewed_by: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)
    completed_at: Mapped[str | None] = mapped_column(String(64), nullable=True)

    student: Mapped["User"] = relationship("User", back_populates="assessments", foreign_keys=[student_id])
    media_recordings: Mapped[list["MediaRecording"]] = relationship(
        "MediaRecording",
        back_populates="assessment",
        cascade="all, delete-orphan",
    )


class MediaRecording(Base):
    __tablename__ = "media_recordings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    assessment_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("assessments.id", ondelete="CASCADE"), nullable=True, index=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id: Mapped[str] = mapped_column(String(16), nullable=False, default="q1")
    media_type: Mapped[str] = mapped_column(String(16), nullable=False)  # 'audio' | 'video'
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
    file_path: Mapped[str] = mapped_column(Text, nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duration_seconds: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    transcript: Mapped[str] = mapped_column(Text, nullable=False, default="")
    consent_granted: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    retention_policy: Mapped[str] = mapped_column(String(120), nullable=False, default="Retained for TA diagnostic review; student may delete anytime.")
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    student: Mapped["User"] = relationship("User", back_populates="media_recordings")
    assessment: Mapped["Assessment | None"] = relationship("Assessment", back_populates="media_recordings")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(String(32), default="info", nullable=False)
    is_read: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="notifications")


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    jti: Mapped[str] = mapped_column(String(64), primary_key=True)
    revoked_at: Mapped[str] = mapped_column(String(64), nullable=False)
