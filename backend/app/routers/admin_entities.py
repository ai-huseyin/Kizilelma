"""Admin Entity CRUD API endpoints for states, rulers, events, routes, and StoryMaps."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_roles
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.user import User
from app.repositories.admin_repository import AdminRepository
from app.repositories.audit_repository import AuditRepository
from app.schemas.admin import (
    CauseEffectAdminResponse,
    CauseEffectCreateRequest,
    CauseEffectUpdateRequest,
    DeleteResponse,
    EventAdminResponse,
    EventCreateRequest,
    EventUpdateRequest,
    RouteAdminResponse,
    RouteCreateRequest,
    RouteUpdateRequest,
    RulerAdminResponse,
    RulerCreateRequest,
    RulerUpdateRequest,
    StateAdminResponse,
    StateCreateRequest,
    StateUpdateRequest,
    StoryMapAdminResponse,
    StoryMapCreateRequest,
    StoryMapUpdateRequest,
    StoryStepAdminResponse,
    StoryStepCreateRequest,
    StoryStepUpdateRequest,
)
from app.services.admin_entity_service import AdminEntityService
from app.services.audit_service import AuditService, extract_client_ip

router = APIRouter(prefix="/admin", tags=["admin-entities"])

_require_admin = require_roles("admin")


def _get_entity_service(db: AsyncSession = Depends(get_db)) -> AdminEntityService:
    """Dependency factory for AdminEntityService."""
    return AdminEntityService(AdminRepository(db), AuditService(AuditRepository(db)))


# ---------------------------------------------------------------------------
# States CRUD
# ---------------------------------------------------------------------------


@router.post(
    "/states",
    response_model=StateAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni devlet oluştur (Admin)",
)
@limiter.limit("30/minute")
async def create_state(
    request: Request,
    payload: StateCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> StateAdminResponse:
    return await service.create_state(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/states/{state_id}",
    response_model=StateAdminResponse,
    summary="Devlet bilgilerini güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_state(
    request: Request,
    state_id: uuid.UUID,
    payload: StateUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> StateAdminResponse:
    return await service.update_state(
        state_id=state_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/states/{state_id}",
    response_model=DeleteResponse,
    summary="Devlet kaydını sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_state(
    request: Request,
    state_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_state(
        state_id=state_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Rulers CRUD
# ---------------------------------------------------------------------------


@router.post(
    "/rulers",
    response_model=RulerAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni hükümdar oluştur (Admin)",
)
@limiter.limit("30/minute")
async def create_ruler(
    request: Request,
    payload: RulerCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> RulerAdminResponse:
    return await service.create_ruler(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/rulers/{ruler_id}",
    response_model=RulerAdminResponse,
    summary="Hükümdar bilgilerini güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_ruler(
    request: Request,
    ruler_id: uuid.UUID,
    payload: RulerUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> RulerAdminResponse:
    return await service.update_ruler(
        ruler_id=ruler_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/rulers/{ruler_id}",
    response_model=DeleteResponse,
    summary="Hükümdar kaydını sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_ruler(
    request: Request,
    ruler_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_ruler(
        ruler_id=ruler_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Events CRUD
# ---------------------------------------------------------------------------


@router.post(
    "/events",
    response_model=EventAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni tarihsel olay oluştur (Admin)",
)
@limiter.limit("30/minute")
async def create_event(
    request: Request,
    payload: EventCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> EventAdminResponse:
    return await service.create_event(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/events/{event_id}",
    response_model=EventAdminResponse,
    summary="Tarihsel olayı güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_event(
    request: Request,
    event_id: uuid.UUID,
    payload: EventUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> EventAdminResponse:
    return await service.update_event(
        event_id=event_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/events/{event_id}",
    response_model=DeleteResponse,
    summary="Tarihsel olayı sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_event(
    request: Request,
    event_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_event(
        event_id=event_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Cause-Effect Relations CRUD
# ---------------------------------------------------------------------------


@router.post(
    "/cause-effects",
    response_model=CauseEffectAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni neden-sonuç bağı oluştur (Admin)",
)
@limiter.limit("30/minute")
async def create_cause_effect(
    request: Request,
    payload: CauseEffectCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> CauseEffectAdminResponse:
    return await service.create_cause_effect(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/cause-effects/{relation_id}",
    response_model=CauseEffectAdminResponse,
    summary="Neden-sonuç bağını güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_cause_effect(
    request: Request,
    relation_id: uuid.UUID,
    payload: CauseEffectUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> CauseEffectAdminResponse:
    return await service.update_cause_effect(
        relation_id=relation_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/cause-effects/{relation_id}",
    response_model=DeleteResponse,
    summary="Neden-sonuç bağını sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_cause_effect(
    request: Request,
    relation_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_cause_effect(
        relation_id=relation_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# Routes CRUD
# ---------------------------------------------------------------------------


@router.post(
    "/routes",
    response_model=RouteAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni tarihsel rota oluştur (Admin)",
)
@limiter.limit("30/minute")
async def create_route(
    request: Request,
    payload: RouteCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> RouteAdminResponse:
    return await service.create_route(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/routes/{route_id}",
    response_model=RouteAdminResponse,
    summary="Tarihsel rotayı güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_route(
    request: Request,
    route_id: uuid.UUID,
    payload: RouteUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> RouteAdminResponse:
    return await service.update_route(
        route_id=route_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/routes/{route_id}",
    response_model=DeleteResponse,
    summary="Tarihsel rotayı sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_route(
    request: Request,
    route_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_route(
        route_id=route_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


# ---------------------------------------------------------------------------
# StoryMaps & StorySteps CRUD
# ---------------------------------------------------------------------------


@router.post(
    "/story-maps",
    response_model=StoryMapAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni StoryMap oluştur (Admin)",
)
@limiter.limit("30/minute")
async def create_story_map(
    request: Request,
    payload: StoryMapCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> StoryMapAdminResponse:
    return await service.create_story_map(
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/story-maps/{story_map_id}",
    response_model=StoryMapAdminResponse,
    summary="StoryMap güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_story_map(
    request: Request,
    story_map_id: uuid.UUID,
    payload: StoryMapUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> StoryMapAdminResponse:
    return await service.update_story_map(
        story_map_id=story_map_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/story-maps/{story_map_id}",
    response_model=DeleteResponse,
    summary="StoryMap sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_story_map(
    request: Request,
    story_map_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_story_map(
        story_map_id=story_map_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.post(
    "/story-maps/{story_map_id}/steps",
    response_model=StoryStepAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="StoryMap altına yeni adım ekle (Admin)",
)
@limiter.limit("30/minute")
async def create_story_step(
    request: Request,
    story_map_id: uuid.UUID,
    payload: StoryStepCreateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> StoryStepAdminResponse:
    return await service.create_story_step(
        story_map_id=story_map_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.patch(
    "/story-steps/{step_id}",
    response_model=StoryStepAdminResponse,
    summary="StoryStep güncelle (Admin)",
)
@limiter.limit("30/minute")
async def update_story_step(
    request: Request,
    step_id: uuid.UUID,
    payload: StoryStepUpdateRequest,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> StoryStepAdminResponse:
    return await service.update_story_step(
        step_id=step_id,
        payload=payload,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )


@router.delete(
    "/story-steps/{step_id}",
    response_model=DeleteResponse,
    summary="StoryStep sil (Admin)",
)
@limiter.limit("20/minute")
async def delete_story_step(
    request: Request,
    step_id: uuid.UUID,
    current_user: User = Depends(_require_admin),
    service: AdminEntityService = Depends(_get_entity_service),
) -> DeleteResponse:
    return await service.delete_story_step(
        step_id=step_id,
        admin_id=current_user.id,
        client_ip=extract_client_ip(request),
    )
