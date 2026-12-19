"""Business logic for StoryMaps with nh3 narration sanitization."""

from __future__ import annotations

from typing import Any, Protocol

from fastapi import HTTPException, status

from app.core.sanitize import sanitize_markdown
from app.schemas.story_map import (
    StoryMapDetailResponse,
    StoryMapListResponse,
    StoryMapSummaryResponse,
    StoryStepResponse,
)


class StoryMapRepositoryProtocol(Protocol):
    """Repository protocol for dependency injection and testing."""

    async def list_published(self) -> list[dict[str, Any]]: ...

    async def get_published_by_slug(self, slug: str) -> dict[str, Any] | None: ...


class StoryMapService:
    """Service layer for StoryMaps listing and sanitized detail retrieval."""

    def __init__(self, repository: StoryMapRepositoryProtocol) -> None:
        self._repo = repository

    async def list_published(self) -> StoryMapListResponse:
        """Return all published StoryMaps."""
        raw_items = await self._repo.list_published()
        items = [StoryMapSummaryResponse(**item) for item in raw_items]
        return StoryMapListResponse(items=items, total=len(items))

    async def get_by_slug(self, slug: str) -> StoryMapDetailResponse:
        """Return a published StoryMap detail with nh3-sanitized step narrations."""
        raw = await self._repo.get_published_by_slug(slug)
        if raw is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Belirtilen anlatımlı tarih turu bulunamadı.",
            )

        sanitized_steps = [
            StoryStepResponse(
                id=step["id"],
                step_order=step["step_order"],
                target_year=step["target_year"],
                title=step["title"],
                narration_md=sanitize_markdown(step["narration_md"]) or "",
                focus_state_id=step["focus_state_id"],
                focus_event_id=step["focus_event_id"],
                camera_bbox_json=step["camera_bbox_json"],
            )
            for step in sorted(raw["steps"], key=lambda s: s["step_order"])
        ]

        return StoryMapDetailResponse(
            id=raw["id"],
            title=raw["title"],
            slug=raw["slug"],
            subtitle=raw["subtitle"],
            era_label=raw["era_label"],
            estimated_minutes=raw["estimated_minutes"],
            steps=sanitized_steps,
        )
