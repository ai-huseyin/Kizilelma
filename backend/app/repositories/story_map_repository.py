"""Async SQLAlchemy repository for published StoryMaps and ordered StorySteps."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.story import StoryMap, StoryStep


class StoryMapRepository:
    """Repository for querying published StoryMaps and their chronological steps."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_published(self) -> list[dict[str, Any]]:
        """Return all published StoryMaps with their step counts."""
        step_count_subq = (
            select(
                StoryStep.story_map_id,
                func.count(StoryStep.id).label("step_count"),
            )
            .group_by(StoryStep.story_map_id)
            .subquery()
        )
        stmt = (
            select(
                StoryMap,
                func.coalesce(step_count_subq.c.step_count, 0).label("step_count"),
            )
            .outerjoin(step_count_subq, StoryMap.id == step_count_subq.c.story_map_id)
            .where(StoryMap.is_published.is_(True))
            .order_by(StoryMap.created_at.asc(), StoryMap.title.asc())
        )
        rows = (await self._db.execute(stmt)).all()
        return [
            {
                "id": str(story.id),
                "title": story.title,
                "slug": story.slug,
                "subtitle": story.subtitle,
                "era_label": story.era_label,
                "estimated_minutes": story.estimated_minutes,
                "step_count": int(step_count or 0),
            }
            for story, step_count in rows
        ]

    async def get_published_by_slug(self, slug: str) -> dict[str, Any] | None:
        """Fetch a single published StoryMap by slug with steps sorted by step_order."""
        stmt = (
            select(StoryMap)
            .options(selectinload(StoryMap.steps))
            .where(StoryMap.slug == slug, StoryMap.is_published.is_(True))
        )
        story = (await self._db.execute(stmt)).scalar_one_or_none()
        if story is None:
            return None

        ordered_steps = sorted(story.steps, key=lambda s: s.step_order)
        return {
            "id": str(story.id),
            "title": story.title,
            "slug": story.slug,
            "subtitle": story.subtitle,
            "era_label": story.era_label,
            "estimated_minutes": story.estimated_minutes,
            "steps": [
                {
                    "id": str(step.id),
                    "step_order": step.step_order,
                    "target_year": step.target_year,
                    "title": step.title,
                    "narration_md": step.narration_md,
                    "focus_state_id": str(step.focus_state_id) if step.focus_state_id else None,
                    "focus_event_id": str(step.focus_event_id) if step.focus_event_id else None,
                    "camera_bbox_json": step.camera_bbox_json,
                }
                for step in ordered_steps
            ],
        }
