"""Pydantic v2 schemas for StoryMaps guided historical tours API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class StoryStepResponse(BaseModel):
    """Single chronological step inside a StoryMap."""

    id: str
    step_order: int
    target_year: int
    title: str
    narration_md: str
    focus_state_id: str | None = None
    focus_event_id: str | None = None
    camera_bbox_json: dict[str, Any] | None = None


class StoryMapSummaryResponse(BaseModel):
    """Summary card item for published StoryMaps list."""

    id: str
    title: str
    slug: str
    subtitle: str | None = None
    era_label: str | None = None
    estimated_minutes: int
    step_count: int = 0


class StoryMapListResponse(BaseModel):
    """List response for published StoryMaps."""

    items: list[StoryMapSummaryResponse]
    total: int


class StoryMapDetailResponse(BaseModel):
    """Full StoryMap detail including ordered steps."""

    id: str
    title: str
    slug: str
    subtitle: str | None = None
    era_label: str | None = None
    estimated_minutes: int
    steps: list[StoryStepResponse] = Field(default_factory=list)
