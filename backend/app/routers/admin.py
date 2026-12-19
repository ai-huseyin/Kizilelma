"""Admin Studio API endpoints: review queue, users, GeoJSON studio, audit logs, and export."""

from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_roles
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.user import User
from app.repositories.admin_repository import AdminRepository
from app.repositories.audit_repository import AuditRepository
from app.schemas.admin import (
    AdminPendingQuestionItem,
    AdminPendingQuestionListResponse,
    AdminQuestionReviewRequest,
    AdminUserItem,
    AdminUserListResponse,
    AdminUserUpdateRequest,
    AuditLogListResponse,
    BorderImportRequest,
    BorderImportResponse,
    BorderValidateRequest,
    BorderValidateResponse,
    ExportFormatLiteral,
    RoleLiteral,
)
from app.services.admin_service import MAX_GEOJSON_PAYLOAD_BYTES, AdminService
from app.services.audit_service import AuditService, extract_client_ip

router = APIRouter(prefix="/admin", tags=["admin"])

_require_admin = require_roles("admin")
_HTTP_413 = 413


def _get_audit_service(db: AsyncSession = Depends(get_db)) -> AuditService:
    """Dependency factory for AuditService."""
    return AuditService(AuditRepository(db))


def _get_admin_service(
    db: AsyncSession = Depends(get_db),
    audit: AuditService = Depends(_get_audit_service),
) -> AdminService:
    """Dependency factory for AdminService."""
    return AdminService(AdminRepository(db), audit)


async def _enforce_max_geojson_size(request: Request) -> None:
    """Reject GeoJSON payloads larger than 5 MB with HTTP 413 Payload Too Large."""
    content_length = request.headers.get("content-length")
    if content_length is not None:
        try:
            if int(content_length) > MAX_GEOJSON_PAYLOAD_BYTES:
                raise HTTPException(
                    status_code=_HTTP_413,
                    detail="GeoJSON yükü en fazla 5 MB olabilir.",
                )
        except ValueError:
            pass

    body = await request.body()
    if len(body) > MAX_GEOJSON_PAYLOAD_BYTES:
        raise HTTPException(
            status_code=_HTTP_413,
            detail="GeoJSON yükü en fazla 5 MB olabilir.",
        )


# ---------------------------------------------------------------------------
# 8.2 Question Review Queue
# ---------------------------------------------------------------------------


@router.get(
    "/questions/pending",
    response_model=AdminPendingQuestionListResponse,
    summary="Onay bekleyen soruları listele (Admin)",
)
@limiter.limit("60/minute")
async def list_pending_questions(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> AdminPendingQuestionListResponse:
    """Return paginated pending teacher questions awaiting moderation."""
    del request, current_user
    return await service.list_pending_questions(page=page, page_size=page_size)


@router.post(
    "/questions/{question_id}/review",
    response_model=AdminPendingQuestionItem,
    summary="Soruyu onayla veya reddet ve audit_logs kaydı oluştur (Admin)",
)
@limiter.limit("60/minute")
async def review_question(
    request: Request,
    question_id: uuid.UUID,
    payload: AdminQuestionReviewRequest,
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> AdminPendingQuestionItem:
    """Approve or reject a submitted question with optional/required review note."""
    return await service.review_question(
        question_id=question_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# 8.3 User Management
# ---------------------------------------------------------------------------


@router.get(
    "/users",
    response_model=AdminUserListResponse,
    summary="Kullanıcıları filtreli ve sayfalı listele (Admin)",
)
@limiter.limit("60/minute")
async def list_users(
    request: Request,
    role: RoleLiteral | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> AdminUserListResponse:
    """List application users with role, status, and search filters."""
    del request, current_user
    return await service.list_users(
        role=role,
        is_active=is_active,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.patch(
    "/users/{user_id}",
    response_model=AdminUserItem,
    summary="Kullanıcı rolünü veya aktiflik durumunu güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_user(
    request: Request,
    user_id: uuid.UUID,
    payload: AdminUserUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> AdminUserItem:
    """Update a user's role or active status with self-demotion/self-lockout protection."""
    return await service.update_user(
        user_id=user_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# 8.5 GeoJSON Border Validation & Import Studio
# ---------------------------------------------------------------------------


@router.post(
    "/borders/validate",
    response_model=BorderValidateResponse,
    dependencies=[Depends(_enforce_max_geojson_size)],
    summary="GeoJSON sınır geometrisini doğrula, alanını hesapla ve önizle (max 5 MB)",
)
@limiter.limit("30/minute")
async def validate_border_geojson(
    request: Request,
    payload: BorderValidateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> BorderValidateResponse:
    """Validate Polygon/MultiPolygon GeoJSON via PostGIS ST_IsValid and optional ST_MakeValid."""
    del request, current_user
    return await service.validate_border(payload=payload)


@router.post(
    "/borders/import",
    response_model=BorderImportResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(_enforce_max_geojson_size)],
    summary="Doğrulanmış GeoJSON sınırını PostGIS borders tablosuna içe aktar (max 5 MB)",
)
@limiter.limit("20/minute")
async def import_border_geojson(
    request: Request,
    payload: BorderImportRequest,
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> BorderImportResponse:
    """Validate and persist a historical state border polygon in PostGIS."""
    return await service.import_border(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# 8.6 Audit Logs & Bulk Export
# ---------------------------------------------------------------------------


@router.get(
    "/audit-logs",
    response_model=AuditLogListResponse,
    summary="Yönetici denetim kayıtlarını (audit_logs) sayfalı ve filtreli getir (Admin)",
)
@limiter.limit("60/minute")
async def list_audit_logs(
    request: Request,
    action: str | None = Query(default=None, max_length=80),
    entity_type: str | None = Query(default=None, max_length=60),
    actor_user_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(_require_admin),
    audit_service: AuditService = Depends(_get_audit_service),
) -> AuditLogListResponse:
    """Return paginated audit log entries filtered by action, entity_type, or actor."""
    del request, current_user
    return await audit_service.list_logs(
        action=action,
        entity_type=entity_type,
        actor_user_id=actor_user_id,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/export",
    summary="Veri yedeğini toplu JSON veya GeoJSON olarak dışa aktar (Admin)",
)
@limiter.limit("15/minute")
async def export_admin_data(
    request: Request,
    export_format: ExportFormatLiteral = Query(default="json", alias="format"),
    current_user: User = Depends(_require_admin),
    service: AdminService = Depends(_get_admin_service),
) -> Response:
    """Export core historical tables as downloadable JSON or GeoJSON FeatureCollection."""
    payload, filename = await service.export_data(
        export_format=export_format,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )
    media_type = (
        "application/geo+json; charset=utf-8"
        if export_format == "geojson"
        else "application/json; charset=utf-8"
    )
    return Response(
        content=json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8"),
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
