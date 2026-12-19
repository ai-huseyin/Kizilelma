"""StoryMaps API endpoints for guided historical map tours."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.repositories.story_map_repository import StoryMapRepository
from app.schemas.story_map import StoryMapDetailResponse, StoryMapListResponse
from app.services.story_map_service import StoryMapService

router = APIRouter(prefix="/story-maps", tags=["story-maps"])


def _get_story_map_service(db: AsyncSession = Depends(get_db)) -> StoryMapService:
    """Dependency factory for StoryMapService."""
    return StoryMapService(StoryMapRepository(db))


@router.get(
    "",
    response_model=StoryMapListResponse,
    summary="Yayında olan anlatımlı tarih turlarını (StoryMaps) listele",
)
async def list_story_maps(
    service: StoryMapService = Depends(_get_story_map_service),
) -> StoryMapListResponse:
    """Return all published StoryMaps."""
    return await service.list_published()


@router.get(
    "/{slug}",
    response_model=StoryMapDetailResponse,
    summary="Anlatımlı tarih turu detayı ve sıralı adımları",
)
async def get_story_map_detail(
    slug: str,
    service: StoryMapService = Depends(_get_story_map_service),
) -> StoryMapDetailResponse:
    """Return a published StoryMap and its chronological steps."""
    return await service.get_by_slug(slug=slug)
