"""Cause-Effect Matrix and Causal Chain API endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.repositories.cause_effect_repository import CauseEffectRepository
from app.schemas.cause_effect import (
    CauseEffectChainResponse,
    CauseEffectGraphResponse,
    EventTypeLiteral,
    RelationTypeLiteral,
)
from app.services.cause_effect_service import CauseEffectService

router = APIRouter(prefix="/cause-effects", tags=["cause-effects"])


def _get_cause_effect_service(db: AsyncSession = Depends(get_db)) -> CauseEffectService:
    """Dependency factory for CauseEffectService."""
    return CauseEffectService(CauseEffectRepository(db))


@router.get(
    "",
    response_model=CauseEffectGraphResponse,
    summary="Filtrelenebilir Neden–Sonuç matrisi ve olay grafı",
)
async def list_cause_effects(
    year_from: int | None = Query(default=None, ge=500, le=2100, description="Başlangıç yılı"),
    year_to: int | None = Query(default=None, ge=500, le=2100, description="Bitiş yılı"),
    state_id: uuid.UUID | None = Query(default=None, description="Devlet UUID filtresi"),
    event_type: EventTypeLiteral | None = Query(default=None, description="Olay türü filtresi"),
    relation_type: RelationTypeLiteral | None = Query(
        default=None,
        description="İlişki türü filtresi (direct, structural, trigger, consequence)",
    ),
    service: CauseEffectService = Depends(_get_cause_effect_service),
) -> CauseEffectGraphResponse:
    """Return event nodes and cause-effect edges matching optional filters."""
    return await service.get_graph(
        year_from=year_from,
        year_to=year_to,
        state_id=state_id,
        event_type=event_type,
        relation_type=relation_type,
    )


@router.get(
    "/chain/{event_id}",
    response_model=CauseEffectChainResponse,
    summary="Seçili olayın geriye ve ileriye dönük neden-sonuç zinciri (depth<=2)",
)
async def get_cause_effect_chain(
    event_id: str,
    depth: int = Query(default=2, ge=1, le=2, description="Maksimum zincir derinliği (1 veya 2)"),
    service: CauseEffectService = Depends(_get_cause_effect_service),
) -> CauseEffectChainResponse:
    """Return backward causes and forward effects around event_id with cycle protection."""
    return await service.get_chain(event_id=event_id, max_depth=depth)
