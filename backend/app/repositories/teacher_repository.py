"""Async SQLAlchemy repository for Teacher Studio (questions, assignments, reports)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.quiz import Option, Question, QuizAssignment, QuizSession
from app.models.user import User


class TeacherRepository:
    """Data access layer for teacher question proposals and classroom assignments."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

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
    ) -> Question:
        """Create a teacher-proposed question strictly in 'pending' moderation status."""
        target_geom = None
        if target_lat is not None and target_lng is not None:
            target_geom = func.ST_SetSRID(func.ST_MakePoint(target_lng, target_lat), 4326)

        question = Question(
            prompt_text=prompt_text,
            question_type=question_type,
            year_from=year_from,
            year_to=year_to,
            state_id=state_id,
            event_id=event_id,
            target_geom=target_geom,
            difficulty=difficulty,
            explanation=explanation,
            status="pending",
            review_note=None,
            created_by=created_by,
            approved_by=None,
        )
        for opt in options_data:
            question.options.append(
                Option(
                    option_text=opt["option_text"],
                    sort_order=opt["sort_order"],
                    is_correct=opt["is_correct"],
                    feedback_text=opt.get("feedback_text"),
                    metadata_json=opt.get("metadata_json"),
                )
            )
        self._db.add(question)
        await self._db.commit()
        stmt = (
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.id == question.id)
        )
        result = await self._db.execute(stmt)
        return result.scalar_one()

    async def list_questions_by_creator(
        self,
        *,
        teacher_id: uuid.UUID,
        status_filter: str | None = None,
    ) -> list[Question]:
        """List questions proposed by a specific teacher."""
        stmt = (
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.created_by == teacher_id)
        )
        if status_filter is not None:
            stmt = stmt.where(Question.status == status_filter)
        stmt = stmt.order_by(Question.created_at.desc())
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def join_code_exists(self, join_code: str) -> bool:
        """Check if a 6-character join code is already in use."""
        stmt = select(QuizAssignment.id).where(QuizAssignment.join_code == join_code)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def create_assignment(
        self,
        *,
        teacher_id: uuid.UUID,
        title: str,
        join_code: str,
        filter_json: dict[str, Any] | None,
        question_ids_json: list[str] | None,
        expires_at: datetime | None,
    ) -> QuizAssignment:
        """Persist a new classroom quiz assignment."""
        assignment = QuizAssignment(
            teacher_id=teacher_id,
            title=title,
            join_code=join_code,
            filter_json=filter_json,
            question_ids_json=question_ids_json,
            expires_at=expires_at,
            is_active=True,
        )
        self._db.add(assignment)
        await self._db.commit()
        await self._db.refresh(assignment)
        return assignment

    async def list_assignments_by_teacher(self, teacher_id: uuid.UUID) -> list[QuizAssignment]:
        """List classroom assignments owned by a specific teacher."""
        stmt = (
            select(QuizAssignment)
            .where(QuizAssignment.teacher_id == teacher_id)
            .order_by(QuizAssignment.created_at.desc())
        )
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def get_assignment_by_id(self, assignment_id: uuid.UUID) -> QuizAssignment | None:
        """Fetch an assignment by ID."""
        stmt = select(QuizAssignment).where(QuizAssignment.id == assignment_id)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_assignment_attempts(self, assignment_id: uuid.UUID) -> list[dict[str, Any]]:
        """Fetch all student quiz attempts linked to an assignment with learner info."""
        stmt = (
            select(
                QuizSession.id.label("session_id"),
                QuizSession.total_questions,
                QuizSession.correct_count,
                QuizSession.score_percent,
                QuizSession.duration_seconds,
                QuizSession.completed_at,
                QuizSession.created_at,
                User.full_name.label("student_name"),
                User.email.label("student_email"),
            )
            .select_from(QuizSession)
            .outerjoin(User, QuizSession.user_id == User.id)
            .where(QuizSession.assignment_id == assignment_id)
            .order_by(QuizSession.completed_at.desc().nullslast(), QuizSession.created_at.desc())
        )
        rows = (await self._db.execute(stmt)).mappings().all()
        return [dict(row) for row in rows]
