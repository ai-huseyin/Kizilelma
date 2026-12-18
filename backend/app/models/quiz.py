"""Quiz engine, question bank, options, assignments, sessions, and answers ORM models."""

import uuid
from datetime import datetime
from typing import Any

from geoalchemy2 import Geometry
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, CreatedAtMixin, TimestampMixin, UUIDPrimaryKeyMixin


class Question(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Multi-type historical assessment question."""

    __tablename__ = "questions"
    __table_args__ = (
        CheckConstraint(
            "question_type IN ('mcq', 'map_click', 'chronology', 'cause_effect_match')",
            name="question_type_valid",
        ),
        CheckConstraint(
            "difficulty IN ('easy', 'medium', 'hard')",
            name="difficulty_valid",
        ),
        CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="status_valid",
        ),
        CheckConstraint("year_to >= year_from", name="question_year_range_valid"),
        Index("ix_questions_status", "status"),
        Index("ix_questions_year_range", "year_from", "year_to"),
        Index("ix_questions_type", "question_type"),
        Index("ix_questions_target_geom_gist", "target_geom", postgresql_using="gist"),
    )

    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    question_type: Mapped[str] = mapped_column(String(30), nullable=False)
    year_from: Mapped[int] = mapped_column(Integer, nullable=False)
    year_to: Mapped[int] = mapped_column(Integer, nullable=False)
    state_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("states.id", ondelete="SET NULL"),
        nullable=True,
    )
    event_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("events.id", ondelete="SET NULL"),
        nullable=True,
    )
    target_geom: Mapped[object | None] = mapped_column(
        Geometry(geometry_type="GEOMETRY", srid=4326, spatial_index=False),
        nullable=True,
    )
    difficulty: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    review_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    options: Mapped[list["Option"]] = relationship(
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="Option.sort_order",
    )


class Option(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Answer option or structured item for a question."""

    __tablename__ = "options"
    __table_args__ = (Index("ix_options_question_id", "question_id"),)

    question_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("questions.id", ondelete="CASCADE"),
        nullable=False,
    )
    option_text: Mapped[str] = mapped_column(String(500), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    feedback_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)

    question: Mapped["Question"] = relationship(back_populates="options")


class QuizAssignment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Teacher-created quiz assignment with unique 6-character join code."""

    __tablename__ = "quiz_assignments"
    __table_args__ = (
        CheckConstraint("char_length(join_code) = 6", name="join_code_length"),
        Index("ix_quiz_assignments_teacher_id", "teacher_id"),
    )

    teacher_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    join_code: Mapped[str] = mapped_column(String(6), unique=True, nullable=False, index=True)
    filter_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    question_ids_json: Mapped[list[str] | None] = mapped_column(JSONB, nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class QuizSession(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Completed or in-progress quiz attempt."""

    __tablename__ = "quiz_sessions"
    __table_args__ = (
        CheckConstraint("total_questions >= 0", name="total_questions_non_negative"),
        CheckConstraint("correct_count >= 0", name="correct_count_non_negative"),
        CheckConstraint(
            "score_percent >= 0.0 AND score_percent <= 100.0",
            name="score_percent_range",
        ),
        Index("ix_quiz_sessions_user_id", "user_id"),
        Index("ix_quiz_sessions_assignment_id", "assignment_id"),
        Index("ix_quiz_sessions_completed_at", "completed_at"),
    )

    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    assignment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("quiz_assignments.id", ondelete="SET NULL"),
        nullable=True,
    )
    filter_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    score_percent: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    answers: Mapped[list["QuizAnswer"]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
    )


class QuizAnswer(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Individual answer submitted within a quiz session."""

    __tablename__ = "quiz_answers"
    __table_args__ = (
        Index("ix_quiz_answers_session_id", "session_id"),
        Index("ix_quiz_answers_question_id", "question_id"),
    )

    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("quiz_sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("questions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    selected_option_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("options.id", ondelete="SET NULL"),
        nullable=True,
    )
    submitted_payload_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    response_time_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)

    session: Mapped["QuizSession"] = relationship(back_populates="answers")
