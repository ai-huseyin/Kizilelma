"""Multi-format quiz engine and adaptive analytics API endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user_optional, require_roles
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.user import User
from app.repositories.quiz_repository import QuizRepository
from app.schemas.quiz import (
    QuizAnalyticsResponse,
    QuizAnswerFeedbackResponse,
    QuizAnswerSubmitRequest,
    QuizSessionCompleteResponse,
    QuizSessionCreateRequest,
    QuizSessionStartResponse,
)
from app.services.quiz_service import QuizService

router = APIRouter(prefix="/quizzes", tags=["quizzes"])

_require_registered_plus = require_roles("registered", "teacher", "admin")


def _get_quiz_service(db: AsyncSession = Depends(get_db)) -> QuizService:
    """Dependency factory for QuizService."""
    return QuizService(QuizRepository(db))


@router.post(
    "/sessions",
    response_model=QuizSessionStartResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni sınav oturumu oluştur ve başlat (misafir veya kayıtlı kullanıcı)",
)
@limiter.limit("30/minute")
async def start_quiz_session(
    request: Request,
    payload: QuizSessionCreateRequest,
    current_user: User | None = Depends(get_current_user_optional),
    service: QuizService = Depends(_get_quiz_service),
) -> QuizSessionStartResponse:
    """Start a quiz session from approved questions or a classroom assignment join_code."""
    del request
    return await service.start_session(
        payload=payload,
        current_user_id=current_user.id if current_user else None,
    )


@router.post(
    "/sessions/{session_id}/answer",
    response_model=QuizAnswerFeedbackResponse,
    summary="Çok formatlı sınav yanıtını değerlendir ve anlık geri bildirim al",
)
@limiter.limit("120/minute")
async def submit_quiz_answer(
    request: Request,
    session_id: uuid.UUID,
    payload: QuizAnswerSubmitRequest,
    current_user: User | None = Depends(get_current_user_optional),
    service: QuizService = Depends(_get_quiz_service),
) -> QuizAnswerFeedbackResponse:
    """Grade mcq, map_click (PostGIS), chronology, or cause_effect_match answer."""
    del request
    return await service.submit_answer(
        session_id=session_id,
        payload=payload,
        current_user_id=current_user.id if current_user else None,
    )


@router.post(
    "/sessions/{session_id}/complete",
    response_model=QuizSessionCompleteResponse,
    summary="Sınav oturumunu tamamla ve skor özetini al",
)
@limiter.limit("60/minute")
async def complete_quiz_session(
    request: Request,
    session_id: uuid.UUID,
    current_user: User | None = Depends(get_current_user_optional),
    service: QuizService = Depends(_get_quiz_service),
) -> QuizSessionCompleteResponse:
    """Finalize a quiz attempt, recording duration and final score percentage."""
    del request
    return await service.complete_session(
        session_id=session_id,
        current_user_id=current_user.id if current_user else None,
    )


@router.get(
    "/analytics/me",
    response_model=QuizAnalyticsResponse,
    summary="Kayıtlı kullanıcının yüzyıl bazlı ustalık ve zayıf dönem analizini getir",
)
@limiter.limit("60/minute")
async def get_my_quiz_analytics(
    request: Request,
    current_user: User = Depends(_require_registered_plus),
    service: QuizService = Depends(_get_quiz_service),
) -> QuizAnalyticsResponse:
    """Return century-based accuracy breakdown and weak-period recommendations."""
    del request
    return await service.get_my_analytics(current_user_id=current_user.id)
