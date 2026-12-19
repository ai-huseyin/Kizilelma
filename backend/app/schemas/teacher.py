"""Pydantic v2 schemas for Teacher Studio (question proposals, assignments, reports)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.quiz import DifficultyLiteral, QuestionTypeLiteral

QuestionStatusLiteral = Literal["pending", "approved", "rejected"]


class TeacherOptionCreate(BaseModel):
    """Option input when a teacher proposes a new question."""

    model_config = ConfigDict(extra="forbid")

    option_text: str = Field(min_length=1, max_length=500)
    sort_order: int = Field(default=1, ge=0, le=100)
    is_correct: bool = False
    feedback_text: str | None = Field(default=None, max_length=1000)
    metadata_json: dict[str, Any] | None = None


class TeacherQuestionCreateRequest(BaseModel):
    """Request payload for a teacher proposing a new question (always saved as pending)."""

    model_config = ConfigDict(extra="forbid")

    prompt_text: str = Field(min_length=5, max_length=2000)
    question_type: QuestionTypeLiteral
    year_from: int = Field(ge=1000, le=2100)
    year_to: int = Field(ge=1000, le=2100)
    state_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None
    target_lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    target_lng: float | None = Field(default=None, ge=-180.0, le=180.0)
    tolerance_km: float | None = Field(default=150.0, gt=0.0, le=2000.0)
    difficulty: DifficultyLiteral = "medium"
    explanation: str | None = Field(default=None, max_length=2000)
    options: list[TeacherOptionCreate] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_question_rules(self) -> TeacherQuestionCreateRequest:
        if self.year_to < self.year_from:
            raise ValueError("year_to değeri year_from değerinden küçük olamaz.")
        if self.question_type == "mcq":
            if len(self.options) < 2:
                raise ValueError("Çoktan seçmeli sorular en az 2 seçenek içermelidir.")
            if not any(opt.is_correct for opt in self.options):
                raise ValueError("Çoktan seçmeli sorularda en az bir doğru seçenek bulunmalıdır.")
        elif self.question_type == "map_click":
            if self.target_lat is None or self.target_lng is None:
                raise ValueError("Harita tıklama sorularında target_lat ve target_lng zorunludur.")
        elif self.question_type == "chronology":
            if len(self.options) < 2:
                raise ValueError("Kronoloji soruları en az 2 sıralanabilir öğe içermelidir.")
        elif self.question_type == "cause_effect_match" and len(self.options) < 2:
            raise ValueError("Neden-sonuç eşleştirme soruları en az 2 seçenek içermelidir.")
        return self


class TeacherOptionResponse(BaseModel):
    """Option representation in teacher question listings."""

    id: uuid.UUID
    option_text: str
    sort_order: int
    is_correct: bool
    feedback_text: str | None = None


class TeacherQuestionResponse(BaseModel):
    """Question proposed by a teacher, including moderation status and review note."""

    id: uuid.UUID
    prompt_text: str
    question_type: QuestionTypeLiteral
    year_from: int
    year_to: int
    state_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None
    difficulty: DifficultyLiteral
    explanation: str | None = None
    status: QuestionStatusLiteral
    review_note: str | None = None
    created_at: datetime
    options: list[TeacherOptionResponse]


class TeacherQuestionListResponse(BaseModel):
    """List of questions submitted by the authenticated teacher."""

    total: int
    items: list[TeacherQuestionResponse]


class TeacherAssignmentCreateRequest(BaseModel):
    """Request payload to create a classroom assignment with a unique 6-char join code."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=3, max_length=200)
    filter_json: dict[str, Any] | None = None
    question_ids: list[uuid.UUID] | None = Field(default=None, max_length=30)
    expires_at: datetime | None = None


class TeacherAssignmentResponse(BaseModel):
    """Classroom assignment details."""

    id: uuid.UUID
    teacher_id: uuid.UUID
    title: str
    join_code: str
    filter_json: dict[str, Any] | None = None
    question_ids: list[uuid.UUID] | None = None
    expires_at: datetime | None = None
    is_active: bool
    created_at: datetime


class TeacherAssignmentListResponse(BaseModel):
    """List of classroom assignments owned by the teacher."""

    total: int
    items: list[TeacherAssignmentResponse]


class AssignmentStudentAttemptRow(BaseModel):
    """Single student attempt row inside a classroom assignment report."""

    session_id: uuid.UUID
    student_name: str
    student_email: str | None = None
    total_questions: int
    correct_count: int
    score_percent: float
    duration_seconds: int | None = None
    completed_at: datetime | None = None


class TeacherAssignmentReportResponse(BaseModel):
    """Classroom performance report strictly for the assignment's owner teacher."""

    assignment_id: uuid.UUID
    title: str
    join_code: str
    is_active: bool
    expires_at: datetime | None = None
    total_attempts: int
    completed_attempts: int
    average_score_percent: float
    average_duration_seconds: float | None = None
    attempts: list[AssignmentStudentAttemptRow]
