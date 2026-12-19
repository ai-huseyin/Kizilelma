"""Pydantic v2 schemas for multi-format quiz engine and adaptive analytics."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

QuestionTypeLiteral = Literal["mcq", "map_click", "chronology", "cause_effect_match"]
DifficultyLiteral = Literal["easy", "medium", "hard"]
QuizModeLiteral = Literal["standard", "weak_areas", "retry_wrong"]
MasteryLevelLiteral = Literal["weak", "developing", "mastered"]


class QuizSessionCreateRequest(BaseModel):
    """Parameters for starting a new quiz session."""

    model_config = ConfigDict(extra="forbid")

    year_from: int | None = Field(default=None, ge=1000, le=2100)
    year_to: int | None = Field(default=None, ge=1000, le=2100)
    state_id: uuid.UUID | None = None
    difficulty: DifficultyLiteral | None = None
    question_types: list[QuestionTypeLiteral] | None = None
    count: int = Field(default=10, ge=1, le=30)
    mode: QuizModeLiteral = "standard"
    join_code: str | None = Field(default=None, min_length=6, max_length=6)

    @model_validator(mode="after")
    def validate_years(self) -> QuizSessionCreateRequest:
        if (
            self.year_from is not None
            and self.year_to is not None
            and self.year_to < self.year_from
        ):
            raise ValueError("year_to değeri year_from değerinden küçük olamaz.")
        if self.join_code is not None:
            self.join_code = self.join_code.strip().upper()
            if len(self.join_code) != 6:
                raise ValueError("Katılım kodu tam olarak 6 karakter olmalıdır.")
        return self


class QuizOptionPublic(BaseModel):
    """Sanitized option returned when starting a quiz (no answer leakage)."""

    id: uuid.UUID
    option_text: str
    pair_role: str | None = None


class QuizQuestionPublic(BaseModel):
    """Sanitized question returned when starting a quiz (no answer/coord leakage)."""

    id: uuid.UUID
    prompt_text: str
    question_type: QuestionTypeLiteral
    year_from: int
    year_to: int
    state_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None
    difficulty: DifficultyLiteral
    options: list[QuizOptionPublic]


class QuizSessionStartResponse(BaseModel):
    """Response returned when a new quiz session is created."""

    session_id: uuid.UUID
    mode: QuizModeLiteral
    assignment_id: uuid.UUID | None = None
    assignment_title: str | None = None
    total_questions: int
    questions: list[QuizQuestionPublic]
    created_at: datetime


class CauseEffectPairInput(BaseModel):
    """Single cause-effect match pair submitted by the learner."""

    model_config = ConfigDict(extra="forbid")

    cause_option_id: uuid.UUID
    effect_option_id: uuid.UUID


class QuizAnswerSubmitRequest(BaseModel):
    """Multi-format answer submission payload."""

    model_config = ConfigDict(extra="forbid")

    question_id: uuid.UUID
    selected_option_id: uuid.UUID | None = None
    clicked_lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    clicked_lng: float | None = Field(default=None, ge=-180.0, le=180.0)
    ordered_option_ids: list[uuid.UUID] | None = None
    matched_pairs: list[CauseEffectPairInput] | None = None
    response_time_ms: int | None = Field(default=None, ge=0, le=3_600_000)


class FocusCoords(BaseModel):
    """Map coordinates to focus after answering a question."""

    lat: float
    lng: float


class QuizAnswerFeedbackResponse(BaseModel):
    """Immediate grading feedback and map focus context after an answer."""

    answer_id: uuid.UUID
    session_id: uuid.UUID
    question_id: uuid.UUID
    question_type: QuestionTypeLiteral
    is_correct: bool
    explanation: str | None = None
    option_feedback: str | None = None
    distance_km: float | None = None
    tolerance_km: float | None = None
    focus_coords: FocusCoords | None = None
    focus_year: int
    state_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None
    correct_option_ids: list[uuid.UUID] = Field(default_factory=list)


class QuizSessionCompleteResponse(BaseModel):
    """Final score and timing summary for a completed quiz session."""

    session_id: uuid.UUID
    total_questions: int
    answered_count: int
    correct_count: int
    score_percent: float
    duration_seconds: int
    completed_at: datetime


class CenturyMasteryItem(BaseModel):
    """Per-century accuracy and mastery classification."""

    century_label: str
    year_from: int
    year_to: int
    total_answered: int
    correct_count: int
    accuracy_percent: float
    mastery_level: MasteryLevelLiteral


class QuizAnalyticsResponse(BaseModel):
    """Adaptive learning analytics for the authenticated learner."""

    total_sessions: int
    completed_sessions: int
    total_answered: int
    total_correct: int
    overall_accuracy_percent: float
    retry_wrong_count: int
    centuries: list[CenturyMasteryItem]
    weak_centuries: list[CenturyMasteryItem]
