"""Business logic for Teacher Studio (question proposals, assignments, reports, CSV export)."""

from __future__ import annotations

import csv
import io
import secrets
import uuid
from datetime import datetime
from typing import Any, Protocol

from fastapi import HTTPException, status

from app.core.sanitize import sanitize_markdown
from app.models.quiz import Question, QuizAssignment
from app.schemas.teacher import (
    AssignmentStudentAttemptRow,
    TeacherAssignmentCreateRequest,
    TeacherAssignmentListResponse,
    TeacherAssignmentReportResponse,
    TeacherAssignmentResponse,
    TeacherOptionResponse,
    TeacherQuestionCreateRequest,
    TeacherQuestionListResponse,
    TeacherQuestionResponse,
)

# Ambiguity-free uppercase alphabet for 6-character classroom join codes.
_JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


class TeacherRepositoryProtocol(Protocol):
    """Repository interface for Teacher Studio operations."""

    async def create_pending_question(
        self,
        *,
        created_by: uuid.UUID,
        prompt_text: str,
        question_type: str,
        year_from: int,
        year_to: int,
        state_id: uuid.UUID | None,
        event_id: uuid.UUID | None,
        target_lat: float | None,
        target_lng: float | None,
        difficulty: str,
        explanation: str | None,
        options_data: list[dict[str, Any]],
    ) -> Question: ...

    async def list_questions_by_creator(
        self,
        *,
        teacher_id: uuid.UUID,
        status_filter: str | None = None,
    ) -> list[Question]: ...

    async def join_code_exists(self, join_code: str) -> bool: ...

    async def create_assignment(
        self,
        *,
        teacher_id: uuid.UUID,
        title: str,
        join_code: str,
        filter_json: dict[str, Any] | None,
        question_ids_json: list[str] | None,
        expires_at: datetime | None,
    ) -> QuizAssignment: ...

    async def list_assignments_by_teacher(self, teacher_id: uuid.UUID) -> list[QuizAssignment]: ...

    async def get_assignment_by_id(self, assignment_id: uuid.UUID) -> QuizAssignment | None: ...

    async def get_assignment_attempts(self, assignment_id: uuid.UUID) -> list[dict[str, Any]]: ...


def sanitize_csv_cell(value: Any) -> str:
    """Neutralize CSV Formula Injection (DDE / spreadsheet formulas) with a leading quote."""
    if value is None:
        return ""
    text = str(value)
    stripped = text.lstrip(" ")
    if text.startswith(_CSV_FORMULA_PREFIXES) or stripped.startswith(_CSV_FORMULA_PREFIXES):
        return f"'{text}"
    return text


def _serialize_teacher_question(question: Question) -> TeacherQuestionResponse:
    return TeacherQuestionResponse(
        id=question.id,
        prompt_text=question.prompt_text,
        question_type=question.question_type,  # type: ignore[arg-type]
        year_from=question.year_from,
        year_to=question.year_to,
        state_id=question.state_id,
        event_id=question.event_id,
        difficulty=question.difficulty,  # type: ignore[arg-type]
        explanation=question.explanation,
        status=question.status,  # type: ignore[arg-type]
        review_note=question.review_note,
        created_at=question.created_at,
        options=[
            TeacherOptionResponse(
                id=opt.id,
                option_text=opt.option_text,
                sort_order=opt.sort_order,
                is_correct=opt.is_correct,
                feedback_text=opt.feedback_text,
            )
            for opt in question.options
        ],
    )


def _serialize_assignment(assignment: QuizAssignment) -> TeacherAssignmentResponse:
    q_ids = (
        [uuid.UUID(str(qid)) for qid in assignment.question_ids_json]
        if assignment.question_ids_json
        else None
    )
    return TeacherAssignmentResponse(
        id=assignment.id,
        teacher_id=assignment.teacher_id,
        title=assignment.title,
        join_code=assignment.join_code,
        filter_json=assignment.filter_json,
        question_ids=q_ids,
        expires_at=assignment.expires_at,
        is_active=assignment.is_active,
        created_at=assignment.created_at,
    )


class TeacherService:
    """Service layer for teacher question proposals, classroom assignments, and reports."""

    def __init__(self, repo: TeacherRepositoryProtocol) -> None:
        self._repo = repo

    async def propose_question(
        self,
        *,
        teacher_id: uuid.UUID,
        payload: TeacherQuestionCreateRequest,
    ) -> TeacherQuestionResponse:
        """Create a new question strictly with status='pending' for admin moderation."""
        clean_prompt = sanitize_markdown(payload.prompt_text) or ""
        clean_explanation = sanitize_markdown(payload.explanation)

        options_data: list[dict[str, Any]] = []
        if payload.question_type == "map_click" and not payload.options:
            coord_label = f"Hedef Konum ({payload.target_lat:.2f}, {payload.target_lng:.2f})"
            options_data.append(
                {
                    "option_text": coord_label,
                    "sort_order": 1,
                    "is_correct": True,
                    "feedback_text": clean_explanation,
                    "metadata_json": {
                        "tolerance_km": float(payload.tolerance_km or 150.0),
                        "lat": payload.target_lat,
                        "lng": payload.target_lng,
                    },
                }
            )
        else:
            for idx, opt in enumerate(payload.options, start=1):
                meta = dict(opt.metadata_json) if opt.metadata_json else None
                if payload.question_type == "map_click":
                    meta = meta or {}
                    meta.setdefault("tolerance_km", float(payload.tolerance_km or 150.0))
                    meta.setdefault("lat", payload.target_lat)
                    meta.setdefault("lng", payload.target_lng)
                options_data.append(
                    {
                        "option_text": sanitize_markdown(opt.option_text) or opt.option_text,
                        "sort_order": opt.sort_order if opt.sort_order is not None else idx,
                        "is_correct": opt.is_correct,
                        "feedback_text": sanitize_markdown(opt.feedback_text),
                        "metadata_json": meta,
                    }
                )

        question = await self._repo.create_pending_question(
            created_by=teacher_id,
            prompt_text=clean_prompt,
            question_type=payload.question_type,
            year_from=payload.year_from,
            year_to=payload.year_to,
            state_id=payload.state_id,
            event_id=payload.event_id,
            target_lat=payload.target_lat,
            target_lng=payload.target_lng,
            difficulty=payload.difficulty,
            explanation=clean_explanation,
            options_data=options_data,
        )
        return _serialize_teacher_question(question)

    async def list_my_questions(
        self,
        *,
        teacher_id: uuid.UUID,
        status_filter: str | None = None,
    ) -> TeacherQuestionListResponse:
        """List questions proposed by the authenticated teacher."""
        questions = await self._repo.list_questions_by_creator(
            teacher_id=teacher_id,
            status_filter=status_filter,
        )
        items = [_serialize_teacher_question(q) for q in questions]
        return TeacherQuestionListResponse(total=len(items), items=items)

    async def _generate_unique_join_code(self) -> str:
        for _ in range(25):
            code = "".join(secrets.choice(_JOIN_CODE_ALPHABET) for _ in range(6))
            if not await self._repo.join_code_exists(code):
                return code
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Benzersiz katılım kodu üretilemedi, lütfen tekrar deneyiniz.",
        )

    async def create_assignment(
        self,
        *,
        teacher_id: uuid.UUID,
        payload: TeacherAssignmentCreateRequest,
    ) -> TeacherAssignmentResponse:
        """Create a classroom assignment with a unique 6-character join code."""
        join_code = await self._generate_unique_join_code()
        clean_title = sanitize_markdown(payload.title) or payload.title.strip()
        question_ids_json = (
            [str(qid) for qid in payload.question_ids] if payload.question_ids else None
        )
        assignment = await self._repo.create_assignment(
            teacher_id=teacher_id,
            title=clean_title,
            join_code=join_code,
            filter_json=payload.filter_json,
            question_ids_json=question_ids_json,
            expires_at=payload.expires_at,
        )
        return _serialize_assignment(assignment)

    async def list_my_assignments(self, *, teacher_id: uuid.UUID) -> TeacherAssignmentListResponse:
        """List classroom assignments owned by the authenticated teacher."""
        assignments = await self._repo.list_assignments_by_teacher(teacher_id)
        items = [_serialize_assignment(a) for a in assignments]
        return TeacherAssignmentListResponse(total=len(items), items=items)

    async def _get_owned_assignment(
        self,
        *,
        assignment_id: uuid.UUID,
        teacher_id: uuid.UUID,
    ) -> QuizAssignment:
        assignment = await self._repo.get_assignment_by_id(assignment_id)
        if assignment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Sınıf ödevi bulunamadı.",
            )
        if assignment.teacher_id != teacher_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bu ödevin raporuna yalnızca ödevi oluşturan öğretmen erişebilir.",
            )
        return assignment

    async def get_assignment_report(
        self,
        *,
        assignment_id: uuid.UUID,
        teacher_id: uuid.UUID,
    ) -> TeacherAssignmentReportResponse:
        """Return classroom performance report strictly to the owning teacher."""
        assignment = await self._get_owned_assignment(
            assignment_id=assignment_id,
            teacher_id=teacher_id,
        )
        raw_attempts = await self._repo.get_assignment_attempts(assignment.id)

        attempts = [
            AssignmentStudentAttemptRow(
                session_id=row["session_id"],
                student_name=row["student_name"] or "Misafir Öğrenci",
                student_email=row["student_email"],
                total_questions=int(row["total_questions"]),
                correct_count=int(row["correct_count"]),
                score_percent=float(row["score_percent"]),
                duration_seconds=row["duration_seconds"],
                completed_at=row["completed_at"],
            )
            for row in raw_attempts
        ]

        total_attempts = len(attempts)
        completed = [a for a in attempts if a.completed_at is not None]
        avg_score = (
            round(sum(a.score_percent for a in attempts) / total_attempts, 2)
            if total_attempts > 0
            else 0.0
        )
        durations = [a.duration_seconds for a in completed if a.duration_seconds is not None]
        avg_duration = round(sum(durations) / len(durations), 2) if durations else None

        return TeacherAssignmentReportResponse(
            assignment_id=assignment.id,
            title=assignment.title,
            join_code=assignment.join_code,
            is_active=assignment.is_active,
            expires_at=assignment.expires_at,
            total_attempts=total_attempts,
            completed_attempts=len(completed),
            average_score_percent=avg_score,
            average_duration_seconds=avg_duration,
            attempts=attempts,
        )

    async def export_assignment_csv(
        self,
        *,
        assignment_id: uuid.UUID,
        teacher_id: uuid.UUID,
    ) -> tuple[str, str]:
        """Generate a CSV-injection-safe report string and filename for the owning teacher."""
        report = await self.get_assignment_report(
            assignment_id=assignment_id,
            teacher_id=teacher_id,
        )

        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(
            [
                "Odev Basligi",
                "Katilim Kodu",
                "Ogrenci Adi",
                "E-Posta",
                "Dogru Sayisi",
                "Toplam Soru",
                "Basari Yuzdesi",
                "Sure (sn)",
                "Tamamlanma Tarihi",
            ]
        )
        for row in report.attempts:
            completed_str = row.completed_at.isoformat() if row.completed_at else ""
            writer.writerow(
                [
                    sanitize_csv_cell(report.title),
                    sanitize_csv_cell(report.join_code),
                    sanitize_csv_cell(row.student_name),
                    sanitize_csv_cell(row.student_email or ""),
                    sanitize_csv_cell(row.correct_count),
                    sanitize_csv_cell(row.total_questions),
                    sanitize_csv_cell(row.score_percent),
                    sanitize_csv_cell(
                        row.duration_seconds if row.duration_seconds is not None else ""
                    ),
                    sanitize_csv_cell(completed_str),
                ]
            )

        filename = f"odev-raporu-{report.join_code}.csv"
        return buffer.getvalue(), filename
