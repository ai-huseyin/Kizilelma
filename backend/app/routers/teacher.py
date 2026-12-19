"""Teacher Studio API endpoints (question proposals, assignments, IDOR-safe reports & CSV)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_roles
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.user import User
from app.repositories.teacher_repository import TeacherRepository
from app.schemas.teacher import (
    QuestionStatusLiteral,
    TeacherAssignmentCreateRequest,
    TeacherAssignmentListResponse,
    TeacherAssignmentReportResponse,
    TeacherAssignmentResponse,
    TeacherQuestionCreateRequest,
    TeacherQuestionListResponse,
    TeacherQuestionResponse,
)
from app.services.teacher_service import TeacherService

router = APIRouter(prefix="/teacher", tags=["teacher"])

_require_teacher_or_admin = require_roles("teacher", "admin")


def _get_teacher_service(db: AsyncSession = Depends(get_db)) -> TeacherService:
    """Dependency factory for TeacherService."""
    return TeacherService(TeacherRepository(db))


@router.post(
    "/questions",
    response_model=TeacherQuestionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni soru öner (her zaman pending durumunda kaydedilir)",
)
@limiter.limit("30/minute")
async def propose_teacher_question(
    request: Request,
    payload: TeacherQuestionCreateRequest,
    current_user: User = Depends(_require_teacher_or_admin),
    service: TeacherService = Depends(_get_teacher_service),
) -> TeacherQuestionResponse:
    """Submit a new historical assessment question for admin moderation."""
    del request
    return await service.propose_question(
        teacher_id=current_user.id,
        payload=payload,
    )


@router.get(
    "/questions",
    response_model=TeacherQuestionListResponse,
    summary="Öğretmenin kendi önerdiği soruları ve onay/red notlarını listele",
)
@limiter.limit("60/minute")
async def list_teacher_questions(
    request: Request,
    status_filter: QuestionStatusLiteral | None = Query(
        default=None,
        alias="status",
        description="Durum filtresi (pending, approved, rejected)",
    ),
    current_user: User = Depends(_require_teacher_or_admin),
    service: TeacherService = Depends(_get_teacher_service),
) -> TeacherQuestionListResponse:
    """List questions created by the authenticated teacher with review notes."""
    del request
    return await service.list_my_questions(
        teacher_id=current_user.id,
        status_filter=status_filter,
    )


@router.post(
    "/assignments",
    response_model=TeacherAssignmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="6 haneli benzersiz katılım kodlu sınıf ödevi oluştur",
)
@limiter.limit("30/minute")
async def create_teacher_assignment(
    request: Request,
    payload: TeacherAssignmentCreateRequest,
    current_user: User = Depends(_require_teacher_or_admin),
    service: TeacherService = Depends(_get_teacher_service),
) -> TeacherAssignmentResponse:
    """Create a classroom assignment with a cryptographically random 6-char join_code."""
    del request
    return await service.create_assignment(
        teacher_id=current_user.id,
        payload=payload,
    )


@router.get(
    "/assignments",
    response_model=TeacherAssignmentListResponse,
    summary="Öğretmenin kendi oluşturduğu sınıf ödevlerini listele",
)
@limiter.limit("60/minute")
async def list_teacher_assignments(
    request: Request,
    current_user: User = Depends(_require_teacher_or_admin),
    service: TeacherService = Depends(_get_teacher_service),
) -> TeacherAssignmentListResponse:
    """List classroom assignments owned by the authenticated teacher."""
    del request
    return await service.list_my_assignments(teacher_id=current_user.id)


@router.get(
    "/assignments/{assignment_id}/report",
    response_model=TeacherAssignmentReportResponse,
    summary="Sınıf ödevi başarı raporunu getir (yalnızca ödev sahibi öğretmen)",
)
@limiter.limit("60/minute")
async def get_teacher_assignment_report(
    request: Request,
    assignment_id: uuid.UUID,
    current_user: User = Depends(_require_teacher_or_admin),
    service: TeacherService = Depends(_get_teacher_service),
) -> TeacherAssignmentReportResponse:
    """Return assignment performance metrics strictly to the owning teacher."""
    del request
    return await service.get_assignment_report(
        assignment_id=assignment_id,
        teacher_id=current_user.id,
    )


@router.get(
    "/assignments/{assignment_id}/export.csv",
    summary="Sınıf ödevi raporunu CSV olarak indir (CSV Injection korumalı)",
)
@limiter.limit("30/minute")
async def export_teacher_assignment_csv(
    request: Request,
    assignment_id: uuid.UUID,
    current_user: User = Depends(_require_teacher_or_admin),
    service: TeacherService = Depends(_get_teacher_service),
) -> Response:
    """Export assignment results as UTF-8 CSV with formula-injection escaping."""
    del request
    csv_body, filename = await service.export_assignment_csv(
        assignment_id=assignment_id,
        teacher_id=current_user.id,
    )
    return Response(
        content=csv_body.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
