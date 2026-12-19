"""Pydantic v2 schemas for Admin Studio, Review Queue, Users, Entity CRUD, GIS, and Audit Logs."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

# ---------------------------------------------------------------------------
# Common / Literals
# ---------------------------------------------------------------------------

RoleLiteral = Literal["visitor", "registered", "teacher", "admin"]
ReviewDecisionLiteral = Literal["approved", "rejected"]
EventTypeLiteral = Literal["battle", "treaty", "foundation", "reform", "discovery", "crisis"]
RelationTypeLiteral = Literal["direct", "structural", "trigger", "consequence"]
RouteTypeLiteral = Literal["trade", "campaign", "migration", "maritime"]
ExportFormatLiteral = Literal["json", "geojson"]


# ---------------------------------------------------------------------------
# 8.1 & 8.6 Audit Log Schemas
# ---------------------------------------------------------------------------


class AuditLogItem(BaseModel):
    """Single immutable audit log entry."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    actor_user_id: uuid.UUID | None = None
    action: str
    entity_type: str
    entity_id: uuid.UUID | None = None
    diff_json: dict[str, Any] | None = None
    ip_hash: str | None = None
    created_at: datetime


class AuditLogListResponse(BaseModel):
    """Paginated list of audit logs."""

    total: int
    page: int
    page_size: int
    items: list[AuditLogItem]


# ---------------------------------------------------------------------------
# 8.2 Question Review Queue Schemas
# ---------------------------------------------------------------------------


class AdminQuestionOptionItem(BaseModel):
    """Option representation in admin review queue."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    option_text: str
    sort_order: int
    is_correct: bool
    feedback_text: str | None = None
    metadata_json: dict[str, Any] | None = None


class AdminPendingQuestionItem(BaseModel):
    """Pending (or reviewed) question details for admin moderation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    prompt_text: str
    question_type: str
    year_from: int
    year_to: int
    state_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None
    difficulty: str
    explanation: str | None = None
    status: str
    review_note: str | None = None
    created_by: uuid.UUID
    approved_by: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime
    options: list[AdminQuestionOptionItem] = Field(default_factory=list)


class AdminPendingQuestionListResponse(BaseModel):
    """Paginated list of pending questions."""

    total: int
    page: int
    page_size: int
    items: list[AdminPendingQuestionItem]


class AdminQuestionReviewRequest(BaseModel):
    """Admin decision payload for approving or rejecting a question."""

    decision: ReviewDecisionLiteral
    review_note: str | None = Field(default=None, max_length=1000)


# ---------------------------------------------------------------------------
# 8.3 User Management Schemas
# ---------------------------------------------------------------------------


class AdminUserItem(BaseModel):
    """User summary returned to administrators."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    role: str
    is_active: bool
    preferred_theme: str
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class AdminUserListResponse(BaseModel):
    """Paginated user management listing."""

    total: int
    page: int
    page_size: int
    items: list[AdminUserItem]


class AdminUserUpdateRequest(BaseModel):
    """Patch payload for changing user role or active status."""

    role: RoleLiteral | None = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_at_least_one_field(self) -> AdminUserUpdateRequest:
        if self.role is None and self.is_active is None:
            raise ValueError("En az bir alan (role veya is_active) belirtilmelidir.")
        return self


# ---------------------------------------------------------------------------
# 8.4 Entity CRUD Schemas
# ---------------------------------------------------------------------------


class StateCreateRequest(BaseModel):
    """Payload to create a historical state."""

    name: str = Field(min_length=2, max_length=150)
    slug: str = Field(min_length=2, max_length=150, pattern=r"^[a-z0-9-]+$")
    short_summary: str = Field(min_length=5, max_length=500)
    full_description: str | None = None
    capital_name: str | None = Field(default=None, max_length=120)
    founding_year: int = Field(ge=-4000, le=2100)
    dissolution_year: int | None = Field(default=None, ge=-4000, le=2100)
    color_hex: str = Field(default="#8B2635", pattern=r"^#[0-9A-Fa-f]{6}$")
    region_tag: str = Field(default="anatolia", min_length=2, max_length=80)

    @model_validator(mode="after")
    def validate_years(self) -> StateCreateRequest:
        if self.dissolution_year is not None and self.dissolution_year < self.founding_year:
            raise ValueError("Yıkılış yılı kuruluş yılından küçük olamaz.")
        return self


class StateUpdateRequest(BaseModel):
    """Partial update payload for a historical state."""

    name: str | None = Field(default=None, min_length=2, max_length=150)
    slug: str | None = Field(default=None, min_length=2, max_length=150, pattern=r"^[a-z0-9-]+$")
    short_summary: str | None = Field(default=None, min_length=5, max_length=500)
    full_description: str | None = None
    capital_name: str | None = Field(default=None, max_length=120)
    founding_year: int | None = Field(default=None, ge=-4000, le=2100)
    dissolution_year: int | None = Field(default=None, ge=-4000, le=2100)
    color_hex: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    region_tag: str | None = Field(default=None, min_length=2, max_length=80)


class StateAdminResponse(BaseModel):
    """State representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    short_summary: str
    full_description: str | None = None
    capital_name: str | None = None
    founding_year: int
    dissolution_year: int | None = None
    color_hex: str
    region_tag: str
    created_at: datetime
    updated_at: datetime


class RulerCreateRequest(BaseModel):
    """Payload to create a ruler."""

    state_id: uuid.UUID
    name: str = Field(min_length=2, max_length=150)
    title: str | None = Field(default=None, max_length=120)
    reign_start_year: int = Field(ge=-4000, le=2100)
    reign_end_year: int = Field(ge=-4000, le=2100)
    biography_summary: str | None = None
    portrait_note: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def validate_reign(self) -> RulerCreateRequest:
        if self.reign_end_year < self.reign_start_year:
            raise ValueError("Saltanat bitiş yılı başlangıç yılından küçük olamaz.")
        return self


class RulerUpdateRequest(BaseModel):
    """Partial update payload for a ruler."""

    state_id: uuid.UUID | None = None
    name: str | None = Field(default=None, min_length=2, max_length=150)
    title: str | None = Field(default=None, max_length=120)
    reign_start_year: int | None = Field(default=None, ge=-4000, le=2100)
    reign_end_year: int | None = Field(default=None, ge=-4000, le=2100)
    biography_summary: str | None = None
    portrait_note: str | None = Field(default=None, max_length=300)


class RulerAdminResponse(BaseModel):
    """Ruler representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    state_id: uuid.UUID
    name: str
    title: str | None = None
    reign_start_year: int
    reign_end_year: int
    biography_summary: str | None = None
    portrait_note: str | None = None
    created_at: datetime
    updated_at: datetime


class EventCreateRequest(BaseModel):
    """Payload to create a historical event with WGS84 Point coordinates."""

    title: str = Field(min_length=3, max_length=200)
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9-]+$")
    event_year: int = Field(ge=-4000, le=2100)
    event_date_label: str | None = Field(default=None, max_length=80)
    event_type: EventTypeLiteral
    summary: str = Field(min_length=5, max_length=600)
    detail_md: str | None = None
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    importance_level: int = Field(default=3, ge=1, le=5)


class EventUpdateRequest(BaseModel):
    """Partial update payload for a historical event."""

    title: str | None = Field(default=None, min_length=3, max_length=200)
    slug: str | None = Field(default=None, min_length=2, max_length=200, pattern=r"^[a-z0-9-]+$")
    event_year: int | None = Field(default=None, ge=-4000, le=2100)
    event_date_label: str | None = Field(default=None, max_length=80)
    event_type: EventTypeLiteral | None = None
    summary: str | None = Field(default=None, min_length=5, max_length=600)
    detail_md: str | None = None
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    importance_level: int | None = Field(default=None, ge=1, le=5)

    @model_validator(mode="after")
    def validate_coordinates_pair(self) -> EventUpdateRequest:
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Enlem (latitude) ve boylam (longitude) birlikte gönderilmelidir.")
        return self


class EventAdminResponse(BaseModel):
    """Event representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    slug: str
    event_year: int
    event_date_label: str | None = None
    event_type: str
    summary: str
    detail_md: str | None = None
    importance_level: int
    created_at: datetime
    updated_at: datetime


class CauseEffectCreateRequest(BaseModel):
    """Payload to create a directed cause-effect relation between two events."""

    cause_event_id: uuid.UUID
    effect_event_id: uuid.UUID
    relation_type: RelationTypeLiteral
    explanation: str = Field(min_length=5, max_length=2000)
    strength: int = Field(default=3, ge=1, le=5)

    @model_validator(mode="after")
    def validate_distinct(self) -> CauseEffectCreateRequest:
        if self.cause_event_id == self.effect_event_id:
            raise ValueError("Neden ve sonuç olayları aynı olamaz.")
        return self


class CauseEffectUpdateRequest(BaseModel):
    """Partial update payload for a cause-effect relation."""

    relation_type: RelationTypeLiteral | None = None
    explanation: str | None = Field(default=None, min_length=5, max_length=2000)
    strength: int | None = Field(default=None, ge=1, le=5)


class CauseEffectAdminResponse(BaseModel):
    """Cause-effect representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    cause_event_id: uuid.UUID
    effect_event_id: uuid.UUID
    relation_type: str
    explanation: str
    strength: int
    created_at: datetime
    updated_at: datetime


class RouteCreateRequest(BaseModel):
    """Payload to create a historical route with LineString coordinates [[lng, lat], ...]."""

    name: str = Field(min_length=2, max_length=180)
    route_type: RouteTypeLiteral
    valid_from_year: int = Field(ge=-4000, le=2100)
    valid_to_year: int = Field(ge=-4000, le=2100)
    state_id: uuid.UUID | None = None
    summary: str | None = None
    coordinates: list[list[float]] = Field(min_length=2)
    color_hex: str = Field(default="#9A6B2F", pattern=r"^#[0-9A-Fa-f]{6}$")

    @model_validator(mode="after")
    def validate_route(self) -> RouteCreateRequest:
        if self.valid_to_year < self.valid_from_year:
            raise ValueError("Bitiş yılı başlangıç yılından küçük olamaz.")
        for pt in self.coordinates:
            if len(pt) < 2:
                raise ValueError("Her rota noktası [boylam, enlem] çifti içermelidir.")
            lng, lat = pt[0], pt[1]
            if not (-180.0 <= lng <= 180.0 and -90.0 <= lat <= 90.0):
                raise ValueError("Rota koordinatları geçerli WGS84 aralığında olmalıdır.")
        return self


class RouteUpdateRequest(BaseModel):
    """Partial update payload for a historical route."""

    name: str | None = Field(default=None, min_length=2, max_length=180)
    route_type: RouteTypeLiteral | None = None
    valid_from_year: int | None = Field(default=None, ge=-4000, le=2100)
    valid_to_year: int | None = Field(default=None, ge=-4000, le=2100)
    state_id: uuid.UUID | None = None
    summary: str | None = None
    coordinates: list[list[float]] | None = Field(default=None, min_length=2)
    color_hex: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")

    @model_validator(mode="after")
    def validate_coordinates(self) -> RouteUpdateRequest:
        if self.coordinates is not None:
            for pt in self.coordinates:
                if len(pt) < 2:
                    raise ValueError("Her rota noktası [boylam, enlem] çifti içermelidir.")
                lng, lat = pt[0], pt[1]
                if not (-180.0 <= lng <= 180.0 and -90.0 <= lat <= 90.0):
                    raise ValueError("Rota koordinatları geçerli WGS84 aralığında olmalıdır.")
        return self


class RouteAdminResponse(BaseModel):
    """Route representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    route_type: str
    valid_from_year: int
    valid_to_year: int
    state_id: uuid.UUID | None = None
    summary: str | None = None
    color_hex: str
    created_at: datetime
    updated_at: datetime


class StoryMapCreateRequest(BaseModel):
    """Payload to create a StoryMap."""

    title: str = Field(min_length=3, max_length=200)
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9-]+$")
    subtitle: str | None = Field(default=None, max_length=400)
    era_label: str | None = Field(default=None, max_length=100)
    estimated_minutes: int = Field(default=5, ge=1, le=120)
    is_published: bool = False


class StoryMapUpdateRequest(BaseModel):
    """Partial update payload for a StoryMap."""

    title: str | None = Field(default=None, min_length=3, max_length=200)
    slug: str | None = Field(default=None, min_length=2, max_length=200, pattern=r"^[a-z0-9-]+$")
    subtitle: str | None = Field(default=None, max_length=400)
    era_label: str | None = Field(default=None, max_length=100)
    estimated_minutes: int | None = Field(default=None, ge=1, le=120)
    is_published: bool | None = None


class StoryMapAdminResponse(BaseModel):
    """StoryMap representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    slug: str
    subtitle: str | None = None
    era_label: str | None = None
    estimated_minutes: int
    is_published: bool
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime


class StoryStepCreateRequest(BaseModel):
    """Payload to create a StoryStep under a StoryMap."""

    step_order: int = Field(ge=1)
    target_year: int = Field(ge=-4000, le=2100)
    title: str = Field(min_length=2, max_length=200)
    narration_md: str = Field(min_length=5)
    focus_state_id: uuid.UUID | None = None
    focus_event_id: uuid.UUID | None = None
    camera_bbox_json: dict[str, Any] | None = None


class StoryStepUpdateRequest(BaseModel):
    """Partial update payload for a StoryStep."""

    step_order: int | None = Field(default=None, ge=1)
    target_year: int | None = Field(default=None, ge=-4000, le=2100)
    title: str | None = Field(default=None, min_length=2, max_length=200)
    narration_md: str | None = Field(default=None, min_length=5)
    focus_state_id: uuid.UUID | None = None
    focus_event_id: uuid.UUID | None = None
    camera_bbox_json: dict[str, Any] | None = None


class StoryStepAdminResponse(BaseModel):
    """StoryStep representation returned by admin CRUD endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    story_map_id: uuid.UUID
    step_order: int
    target_year: int
    title: str
    narration_md: str
    focus_state_id: uuid.UUID | None = None
    focus_event_id: uuid.UUID | None = None
    camera_bbox_json: dict[str, Any] | None = None
    created_at: datetime
    updated_at: datetime


class DeleteResponse(BaseModel):
    """Confirmation payload for admin entity deletions."""

    deleted: bool = True
    entity_type: str
    entity_id: uuid.UUID


# ---------------------------------------------------------------------------
# 8.5 GeoJSON Border Validation & Import Studio Schemas
# ---------------------------------------------------------------------------


class BorderValidateRequest(BaseModel):
    """Request payload for GeoJSON border validation and preview."""

    geojson: dict[str, Any]
    auto_fix: bool = False


class BorderValidateResponse(BaseModel):
    """Validation diagnostics and normalized MultiPolygon preview."""

    is_valid: bool
    original_is_valid: bool
    was_fixed: bool = False
    reason: str | None = None
    geometry_type: str
    feature_count: int
    area_km2: float
    bbox: list[float] | None = None
    warnings: list[str] = Field(default_factory=list)
    preview_geojson: dict[str, Any] | None = None


class BorderImportRequest(BaseModel):
    """Request payload for importing a validated GeoJSON border into PostGIS."""

    state_id: uuid.UUID
    valid_from_year: int = Field(ge=-4000, le=2100)
    valid_to_year: int = Field(ge=-4000, le=2100)
    source_note: str | None = Field(default=None, max_length=300)
    auto_fix: bool = False
    geojson: dict[str, Any]

    @model_validator(mode="after")
    def validate_years(self) -> BorderImportRequest:
        if self.valid_to_year < self.valid_from_year:
            raise ValueError("Bitiş yılı başlangıç yılından küçük olamaz.")
        return self


class BorderImportResponse(BaseModel):
    """Persisted border metadata after PostGIS import."""

    id: uuid.UUID
    state_id: uuid.UUID
    valid_from_year: int
    valid_to_year: int
    area_km2: float
    source_note: str | None = None
    was_fixed: bool = False
    warnings: list[str] = Field(default_factory=list)
    created_at: datetime
