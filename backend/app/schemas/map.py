"""Pydantic v2 schemas for spatial map snapshot, comparison, detail, search, and timeline."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator


def parse_bbox(bbox_str: str) -> tuple[float, float, float, float]:
    """Parse and validate a 'min_lon,min_lat,max_lon,max_lat' bounding box string."""
    parts = [part.strip() for part in bbox_str.split(",")]
    if len(parts) != 4:
        raise ValueError("bbox 4 değer içermelidir: min_lon,min_lat,max_lon,max_lat")
    try:
        min_lon, min_lat, max_lon, max_lat = (float(p) for p in parts)
    except ValueError as exc:
        raise ValueError("bbox koordinatları geçerli sayı olmalıdır") from exc

    if not (-180.0 <= min_lon <= 180.0 and -180.0 <= max_lon <= 180.0):
        raise ValueError("Boylam (lon) değerleri -180 ile 180 arasında olmalıdır")
    if not (-90.0 <= min_lat <= 90.0 and -90.0 <= max_lat <= 90.0):
        raise ValueError("Enlem (lat) değerleri -90 ile 90 arasında olmalıdır")
    if min_lon >= max_lon or min_lat >= max_lat:
        raise ValueError("bbox için min_lon < max_lon ve min_lat < max_lat olmalıdır")
    return (min_lon, min_lat, max_lon, max_lat)


class MapSnapshotParams(BaseModel):
    """Validated query parameters for GET /api/v1/map/snapshot."""

    year: int = Field(ge=500, le=2100)
    zoom: int = Field(default=5, ge=1, le=18)
    bbox: str | None = Field(default=None, max_length=100)
    include_routes: bool = True
    window: int = Field(default=10, ge=0, le=100)

    @field_validator("bbox")
    @classmethod
    def validate_bbox(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        parse_bbox(value)
        return value.strip()


class MapCompareParams(BaseModel):
    """Validated query parameters for GET /api/v1/map/compare."""

    year_a: int = Field(ge=500, le=2100)
    year_b: int = Field(ge=500, le=2100)
    zoom: int = Field(default=5, ge=1, le=18)


class GeoJSONFeature(BaseModel):
    """Standard GeoJSON Feature object."""

    type: Literal["Feature"] = "Feature"
    id: str
    geometry: dict[str, Any]
    properties: dict[str, Any]


class GeoJSONFeatureCollection(BaseModel):
    """GeoJSON FeatureCollection with KronoHarita snapshot metadata."""

    type: Literal["FeatureCollection"] = "FeatureCollection"
    features: list[GeoJSONFeature]
    metadata: dict[str, Any] = Field(default_factory=dict)


class CompareStateChange(BaseModel):
    """Per-state area and status difference between year_a and year_b."""

    state_id: str
    state_name: str
    state_slug: str
    color_hex: str
    area_a_km2: float
    area_b_km2: float
    area_diff_km2: float
    status: Literal["founded", "dissolved", "expanded", "contracted", "unchanged"]


class CompareSummary(BaseModel):
    """Aggregated comparison metrics between two historical years."""

    newly_founded: list[str]
    dissolved: list[str]
    persisting: list[str]
    total_area_a_km2: float
    total_area_b_km2: float
    total_area_diff_km2: float
    state_changes: list[CompareStateChange]


class MapCompareResponse(BaseModel):
    """Response payload for GET /api/v1/map/compare."""

    year_a: int
    year_b: int
    zoom: int
    layer_a: GeoJSONFeatureCollection
    layer_b: GeoJSONFeatureCollection
    summary: CompareSummary


class RulerPublic(BaseModel):
    """Chronological ruler entry for a state."""

    id: str
    name: str
    title: str | None = None
    reign_start_year: int
    reign_end_year: int
    biography_summary: str | None = None
    portrait_note: str | None = None


class StateEventBrief(BaseModel):
    """Brief event reference associated with a state."""

    id: str
    title: str
    slug: str
    event_year: int
    event_date_label: str | None = None
    event_type: str
    involvement_role: str
    importance_level: int


class StateDetailResponse(BaseModel):
    """Detailed state profile with active ruler, chronology, and events."""

    id: str
    name: str
    slug: str
    short_summary: str
    full_description: str | None = None
    capital_name: str | None = None
    founding_year: int
    dissolution_year: int | None = None
    color_hex: str
    region_tag: str
    queried_year: int | None = None
    active_ruler: RulerPublic | None = None
    rulers: list[RulerPublic]
    events: list[StateEventBrief]


class EventParticipantPublic(BaseModel):
    """State participating in an event."""

    state_id: str
    state_name: str
    state_slug: str
    color_hex: str
    involvement_role: str


class CauseEffectLinkPublic(BaseModel):
    """Direct cause or effect link for an event."""

    event_id: str
    event_title: str
    event_slug: str
    event_year: int
    relation_type: str
    explanation: str
    strength: int


class EventDetailResponse(BaseModel):
    """Detailed historical event payload."""

    id: str
    title: str
    slug: str
    event_year: int
    event_date_label: str | None = None
    event_type: str
    summary: str
    detail_md: str | None = None
    importance_level: int
    lon: float
    lat: float
    participants: list[EventParticipantPublic]
    causes: list[CauseEffectLinkPublic]
    effects: list[CauseEffectLinkPublic]


class SearchResultItem(BaseModel):
    """Weighted global search result item."""

    entity_type: Literal["state", "ruler", "event", "story_map"]
    id: str
    title: str
    subtitle: str | None = None
    slug: str | None = None
    year: int | None = None
    score: float


class SearchResponse(BaseModel):
    """Global search response for Cmd+K."""

    query: str
    total: int
    results: list[SearchResultItem]


class TimelineMarkerItem(BaseModel):
    """Critical historical year marker for the timeline scrubber."""

    year: int
    label: str
    event_slug: str | None = None
    importance_level: int = 5


class TimelineMarkersResponse(BaseModel):
    """Response for GET /api/v1/timeline/markers."""

    min_year: int
    max_year: int
    markers: list[TimelineMarkerItem]
