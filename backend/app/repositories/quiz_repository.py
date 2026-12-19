"""Async SQLAlchemy + PostGIS repository for quiz sessions, grading, and analytics."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from geoalchemy2 import Geography
from sqlalchemy import cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.geography import Event
from app.models.quiz import Option, Question, QuizAnswer, QuizAssignment, QuizSession


class QuizRepository:
    """Data access layer for quiz sessions, multi-format grading, and learner analytics."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_assignment_by_join_code(self, join_code: str) -> QuizAssignment | None:
        """Fetch a classroom assignment by its exact 6-character join code."""
        stmt = select(QuizAssignment).where(QuizAssignment.join_code == join_code)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_approved_questions(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        difficulty: str | None = None,
        question_types: list[str] | None = None,
        question_ids: list[uuid.UUID] | None = None,
    ) -> list[Question]:
        """Fetch only approved questions matching the provided filters with options preloaded."""
        stmt = (
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.status == "approved")
        )
        if year_from is not None:
            stmt = stmt.where(Question.year_to >= year_from)
        if year_to is not None:
            stmt = stmt.where(Question.year_from <= year_to)
        if state_id is not None:
            stmt = stmt.where(Question.state_id == state_id)
        if difficulty is not None:
            stmt = stmt.where(Question.difficulty == difficulty)
        if question_types:
            stmt = stmt.where(Question.question_type.in_(question_types))
        if question_ids is not None:
            if not question_ids:
                return []
            stmt = stmt.where(Question.id.in_(question_ids))

        stmt = stmt.order_by(Question.year_from.asc(), Question.created_at.asc())
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def get_user_answer_history(self, user_id: uuid.UUID) -> list[dict[str, Any]]:
        """Return chronological answer records for a user joined with question metadata."""
        stmt = (
            select(
                QuizAnswer.id.label("answer_id"),
                QuizAnswer.session_id,
                QuizAnswer.question_id,
                QuizAnswer.is_correct,
                QuizAnswer.created_at,
                Question.year_from,
                Question.year_to,
                Question.status.label("question_status"),
            )
            .join(QuizSession, QuizAnswer.session_id == QuizSession.id)
            .join(Question, QuizAnswer.question_id == Question.id)
            .where(QuizSession.user_id == user_id)
            .order_by(QuizAnswer.created_at.asc())
        )
        rows = (await self._db.execute(stmt)).mappings().all()
        return [dict(row) for row in rows]

    async def get_user_sessions_summary(self, user_id: uuid.UUID) -> dict[str, int]:
        """Count total and completed sessions for a user."""
        stmt = select(
            func.count(QuizSession.id).label("total_sessions"),
            func.count(QuizSession.completed_at).label("completed_sessions"),
        ).where(QuizSession.user_id == user_id)
        row = (await self._db.execute(stmt)).mappings().one()
        return {
            "total_sessions": int(row["total_sessions"] or 0),
            "completed_sessions": int(row["completed_sessions"] or 0),
        }

    async def create_session(
        self,
        *,
        user_id: uuid.UUID | None,
        assignment_id: uuid.UUID | None,
        filter_json: dict[str, Any],
        total_questions: int,
    ) -> QuizSession:
        """Persist a new quiz session."""
        session = QuizSession(
            user_id=user_id,
            assignment_id=assignment_id,
            filter_json=filter_json,
            total_questions=total_questions,
            correct_count=0,
            score_percent=0.0,
        )
        self._db.add(session)
        await self._db.commit()
        await self._db.refresh(session)
        return session

    async def get_session_by_id(self, session_id: uuid.UUID) -> QuizSession | None:
        """Fetch a quiz session with its submitted answers preloaded."""
        stmt = (
            select(QuizSession)
            .options(selectinload(QuizSession.answers))
            .where(QuizSession.id == session_id)
        )
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_question_by_id(self, question_id: uuid.UUID) -> Question | None:
        """Fetch a question with its options preloaded."""
        stmt = (
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.id == question_id)
        )
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_existing_answer(
        self,
        session_id: uuid.UUID,
        question_id: uuid.UUID,
    ) -> QuizAnswer | None:
        """Check whether a question has already been answered in this session."""
        stmt = select(QuizAnswer).where(
            QuizAnswer.session_id == session_id,
            QuizAnswer.question_id == question_id,
        )
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def evaluate_map_click(
        self,
        *,
        question_id: uuid.UUID,
        clicked_lat: float,
        clicked_lng: float,
        tolerance_km: float,
    ) -> dict[str, Any] | None:
        """Evaluate a map_click answer using PostGIS ST_Contains, ST_DWithin, and ST_Distance."""
        click_point = func.ST_SetSRID(func.ST_MakePoint(clicked_lng, clicked_lat), 4326)
        geom_expr = func.coalesce(Question.target_geom, Event.location)
        geom_geog = cast(geom_expr, Geography(srid=4326))
        click_geog = cast(click_point, Geography(srid=4326))
        centroid = func.ST_Centroid(geom_expr)

        stmt = (
            select(
                func.ST_Contains(geom_expr, click_point).label("is_contained"),
                func.ST_DWithin(geom_geog, click_geog, tolerance_km * 1000.0).label(
                    "within_tolerance"
                ),
                (func.ST_Distance(geom_geog, click_geog) / 1000.0).label("distance_km"),
                func.ST_Y(centroid).label("target_lat"),
                func.ST_X(centroid).label("target_lng"),
                Event.event_year.label("event_year"),
            )
            .select_from(Question)
            .outerjoin(Event, Question.event_id == Event.id)
            .where(Question.id == question_id)
        )
        row = (await self._db.execute(stmt)).mappings().one_or_none()
        if row is None or row["target_lat"] is None or row["target_lng"] is None:
            return None

        is_contained = bool(row["is_contained"])
        within_tolerance = bool(row["within_tolerance"])
        distance_km = round(float(row["distance_km"] or 0.0), 2)
        return {
            "is_correct": is_contained or within_tolerance,
            "is_contained": is_contained,
            "within_tolerance": within_tolerance,
            "distance_km": distance_km,
            "target_lat": float(row["target_lat"]),
            "target_lng": float(row["target_lng"]),
            "event_year": row["event_year"],
        }

    async def get_question_focus_context(self, question_id: uuid.UUID) -> dict[str, Any]:
        """Extract focus coordinates and event year for post-answer map navigation."""
        geom_expr = func.coalesce(Question.target_geom, Event.location)
        centroid = func.ST_Centroid(geom_expr)
        stmt = (
            select(
                func.ST_Y(centroid).label("focus_lat"),
                func.ST_X(centroid).label("focus_lng"),
                Event.event_year.label("event_year"),
            )
            .select_from(Question)
            .outerjoin(Event, Question.event_id == Event.id)
            .where(Question.id == question_id)
        )
        row = (await self._db.execute(stmt)).mappings().one_or_none()
        if row is None:
            return {"focus_lat": None, "focus_lng": None, "event_year": None}
        return {
            "focus_lat": float(row["focus_lat"]) if row["focus_lat"] is not None else None,
            "focus_lng": float(row["focus_lng"]) if row["focus_lng"] is not None else None,
            "event_year": int(row["event_year"]) if row["event_year"] is not None else None,
        }

    async def create_answer_and_update_session(
        self,
        *,
        session: QuizSession,
        question_id: uuid.UUID,
        selected_option_id: uuid.UUID | None,
        submitted_payload_json: dict[str, Any] | None,
        is_correct: bool,
        response_time_ms: int | None,
    ) -> QuizAnswer:
        """Persist a graded answer and incrementally update session score counters."""
        answer = QuizAnswer(
            session_id=session.id,
            question_id=question_id,
            selected_option_id=selected_option_id,
            submitted_payload_json=submitted_payload_json,
            is_correct=is_correct,
            response_time_ms=response_time_ms,
        )
        self._db.add(answer)
        if is_correct:
            session.correct_count += 1
        if session.total_questions > 0:
            session.score_percent = round(
                (session.correct_count / session.total_questions) * 100.0,
                2,
            )
        await self._db.commit()
        await self._db.refresh(answer)
        return answer

    async def complete_session(
        self,
        *,
        session: QuizSession,
        completed_at: datetime,
        duration_seconds: int,
        score_percent: float,
    ) -> QuizSession:
        """Mark a quiz session as completed with final score and duration."""
        session.completed_at = completed_at
        session.duration_seconds = duration_seconds
        session.score_percent = score_percent
        await self._db.commit()
        await self._db.refresh(session)
        return session

    async def get_options_for_question(self, question_id: uuid.UUID) -> list[Option]:
        """Return ordered options for a given question."""
        stmt = (
            select(Option)
            .where(Option.question_id == question_id)
            .order_by(Option.sort_order.asc(), Option.id.asc())
        )
        result = await self._db.execute(stmt)
        return list(result.scalars().all())
