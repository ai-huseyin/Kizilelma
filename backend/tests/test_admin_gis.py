"""Tests for Admin GIS Studio, Review Queue, User Management, Entity CRUD, and Audit Logs."""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.validation import explain_validity, make_valid

from app.core.deps import get_current_user_optional
from app.main import create_app
from app.models.geography import Border, CauseEffect, Event, Route, Ruler, State
from app.models.quiz import Option, Question
from app.models.story import StoryMap, StoryStep
from app.models.user import AuditLog, User
from app.repositories.admin_repository import PostGISValidationResult
from app.routers.admin import _get_admin_service, _get_audit_service
from app.routers.admin_entities import _get_entity_service
from app.services.admin_entity_service import AdminEntityService
from app.services.admin_service import MAX_GEOJSON_PAYLOAD_BYTES, AdminService
from app.services.audit_service import AuditService

# ---------------------------------------------------------------------------
# Helpers & In-Memory Doubles
# ---------------------------------------------------------------------------


def _make_user(
    *,
    role: str,
    full_name: str,
    email: str,
    user_id: uuid.UUID | None = None,
    is_active: bool = True,
) -> User:
    now = datetime.now(UTC)
    return User(
        id=user_id or uuid.uuid4(),
        full_name=full_name,
        email=email,
        password_hash="argon2id-stub",
        role=role,
        is_active=is_active,
        preferred_theme="light",
        created_at=now,
        updated_at=now,
    )


def _approx_area_km2(geom: Any) -> float:
    """Approximate planar-to-km2 conversion around Anatolia (lat ~39) for unit testing."""
    # 1 deg lat ≈ 111.32 km, 1 deg lng at 39N ≈ 86.5 km
    return round(float(geom.area) * 111.32 * 86.5, 2)


def _extract_multipolygon(geom: Any) -> MultiPolygon | None:
    if geom.is_empty:
        return None
    if isinstance(geom, Polygon):
        return MultiPolygon([geom])
    if isinstance(geom, MultiPolygon):
        return geom
    if hasattr(geom, "geoms"):
        polys: list[Polygon] = []
        for g in geom.geoms:
            if isinstance(g, Polygon):
                polys.append(g)
            elif isinstance(g, MultiPolygon):
                polys.extend(list(g.geoms))
        if polys:
            return MultiPolygon(polys)
    return None


class InMemoryAdminStore:
    """Shared in-memory backing store for FakeAuditRepository and FakeAdminRepository."""

    def __init__(self) -> None:
        now = datetime.now(UTC)
        self.admin_user = _make_user(
            role="admin",
            full_name="Sistem Yöneticisi",
            email="admin@kronoharita.test",
            user_id=uuid.UUID("90000000-0000-0000-0000-000000000001"),
        )
        self.teacher_user = _make_user(
            role="teacher",
            full_name="Tarih Öğretmeni",
            email="teacher@kronoharita.test",
            user_id=uuid.UUID("90000000-0000-0000-0000-000000000002"),
        )
        self.student_user = _make_user(
            role="registered",
            full_name="Kayıtlı Öğrenci",
            email="student@kronoharita.test",
            user_id=uuid.UUID("90000000-0000-0000-0000-000000000003"),
        )

        self.users: dict[uuid.UUID, User] = {
            self.admin_user.id: self.admin_user,
            self.teacher_user.id: self.teacher_user,
            self.student_user.id: self.student_user,
        }
        self.audit_logs: list[AuditLog] = []

        # Seed one state
        self.state_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
        self.states: dict[uuid.UUID, State] = {
            self.state_id: State(
                id=self.state_id,
                name="Osmanlı İmparatorluğu",
                slug="osmanli-imparatorlugu",
                short_summary="1299'da Söğüt'te kurulan cihan devleti.",
                full_description="Detaylı tarihçe.",
                capital_name="Kostantiniyye",
                founding_year=1299,
                dissolution_year=1922,
                color_hex="#8B2635",
                region_tag="anatolia",
                created_at=now,
                updated_at=now,
            )
        }
        self.rulers: dict[uuid.UUID, Ruler] = {}
        self.events: dict[uuid.UUID, Event] = {}
        self.event_geoms: dict[uuid.UUID, dict[str, Any]] = {}
        self.cause_effects: dict[uuid.UUID, CauseEffect] = {}
        self.routes: dict[uuid.UUID, Route] = {}
        self.route_geoms: dict[uuid.UUID, dict[str, Any]] = {}
        self.story_maps: dict[uuid.UUID, StoryMap] = {}
        self.story_steps: dict[uuid.UUID, StoryStep] = {}
        self.borders: dict[uuid.UUID, Border] = {}
        self.border_geoms: dict[uuid.UUID, dict[str, Any]] = {}

        # Seed one pending and one approved question
        self.pending_q_id = uuid.UUID("aaaaaaaa-0000-0000-0000-000000000001")
        pending_q = Question(
            id=self.pending_q_id,
            prompt_text="1453'te İstanbul'u fetheden padişah kimdir?",
            question_type="mcq",
            year_from=1453,
            year_to=1453,
            state_id=self.state_id,
            event_id=None,
            difficulty="easy",
            explanation="Fatih Sultan Mehmed komutasındaki Osmanlı ordusu fethetti.",
            status="pending",
            review_note=None,
            created_by=self.teacher_user.id,
            approved_by=None,
            created_at=now,
            updated_at=now,
        )
        pending_q.options = [
            Option(
                id=uuid.UUID("aaaa0001-0000-0000-0000-000000000001"),
                question_id=self.pending_q_id,
                option_text="II. Mehmed",
                sort_order=1,
                is_correct=True,
                feedback_text="Doğru!",
                metadata_json=None,
                created_at=now,
                updated_at=now,
            )
        ]

        approved_q_id = uuid.UUID("aaaaaaaa-0000-0000-0000-000000000002")
        approved_q = Question(
            id=approved_q_id,
            prompt_text="Onaylı örnek soru",
            question_type="mcq",
            year_from=1299,
            year_to=1326,
            state_id=self.state_id,
            event_id=None,
            difficulty="medium",
            explanation=None,
            status="approved",
            review_note=None,
            created_by=self.teacher_user.id,
            approved_by=self.admin_user.id,
            created_at=now,
            updated_at=now,
        )
        approved_q.options = []

        self.questions: dict[uuid.UUID, Question] = {
            self.pending_q_id: pending_q,
            approved_q_id: approved_q,
        }


class FakeAuditRepository:
    def __init__(self, store: InMemoryAdminStore) -> None:
        self._store = store

    async def create_log(
        self,
        *,
        actor_user_id: uuid.UUID | None,
        action: str,
        entity_type: str,
        entity_id: uuid.UUID | None,
        diff_json: dict[str, Any] | None,
        ip_hash: str | None,
    ) -> AuditLog:
        entry = AuditLog(
            id=uuid.uuid4(),
            actor_user_id=actor_user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            diff_json=diff_json,
            ip_hash=ip_hash,
            created_at=datetime.now(UTC),
        )
        self._store.audit_logs.append(entry)
        return entry

    async def list_logs(
        self,
        *,
        action: str | None = None,
        entity_type: str | None = None,
        actor_user_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> tuple[int, list[AuditLog]]:
        rows = list(reversed(self._store.audit_logs))
        if action:
            rows = [r for r in rows if r.action == action]
        if entity_type:
            rows = [r for r in rows if r.entity_type == entity_type]
        if actor_user_id is not None:
            rows = [r for r in rows if r.actor_user_id == actor_user_id]
        total = len(rows)
        start = (page - 1) * page_size
        return total, rows[start : start + page_size]


class FakeAdminRepository:
    def __init__(self, store: InMemoryAdminStore) -> None:
        self._store = store

    async def commit(self) -> None:
        return None

    # Questions
    async def list_pending_questions(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[int, list[Question]]:
        pending = [q for q in self._store.questions.values() if q.status == "pending"]
        start = (page - 1) * page_size
        return len(pending), pending[start : start + page_size]

    async def get_question_by_id(self, question_id: uuid.UUID) -> Question | None:
        return self._store.questions.get(question_id)

    async def review_question(
        self,
        *,
        question: Question,
        decision: str,
        review_note: str | None,
        admin_id: uuid.UUID,
    ) -> Question:
        question.status = decision
        question.review_note = review_note
        question.approved_by = admin_id if decision == "approved" else None
        question.updated_at = datetime.now(UTC)
        return question

    # Users
    async def list_users(
        self,
        *,
        role: str | None = None,
        is_active: bool | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> tuple[int, list[User]]:
        users = list(self._store.users.values())
        if role:
            users = [u for u in users if u.role == role]
        if is_active is not None:
            users = [u for u in users if u.is_active == is_active]
        if search:
            q = search.strip().lower()
            users = [u for u in users if q in u.full_name.lower() or q in u.email.lower()]
        start = (page - 1) * page_size
        return len(users), users[start : start + page_size]

    async def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self._store.users.get(user_id)

    async def update_user(
        self,
        *,
        user: User,
        role: str | None = None,
        is_active: bool | None = None,
    ) -> User:
        if role is not None:
            user.role = role
        if is_active is not None:
            user.is_active = is_active
        user.updated_at = datetime.now(UTC)
        return user

    # States
    async def get_state_by_id(self, state_id: uuid.UUID) -> State | None:
        return self._store.states.get(state_id)

    async def get_state_by_slug(self, slug: str) -> State | None:
        return next((s for s in self._store.states.values() if s.slug == slug), None)

    async def create_state(self, data: dict[str, Any]) -> State:
        now = datetime.now(UTC)
        state = State(id=uuid.uuid4(), created_at=now, updated_at=now, **data)
        self._store.states[state.id] = state
        return state

    async def update_state(self, state: State, updates: dict[str, Any]) -> State:
        for k, v in updates.items():
            setattr(state, k, v)
        state.updated_at = datetime.now(UTC)
        return state

    async def delete_state(self, state: State) -> None:
        self._store.states.pop(state.id, None)

    # Rulers
    async def get_ruler_by_id(self, ruler_id: uuid.UUID) -> Ruler | None:
        return self._store.rulers.get(ruler_id)

    async def create_ruler(self, data: dict[str, Any]) -> Ruler:
        now = datetime.now(UTC)
        ruler = Ruler(id=uuid.uuid4(), created_at=now, updated_at=now, **data)
        self._store.rulers[ruler.id] = ruler
        return ruler

    async def update_ruler(self, ruler: Ruler, updates: dict[str, Any]) -> Ruler:
        for k, v in updates.items():
            setattr(ruler, k, v)
        ruler.updated_at = datetime.now(UTC)
        return ruler

    async def delete_ruler(self, ruler: Ruler) -> None:
        self._store.rulers.pop(ruler.id, None)

    # Events
    async def get_event_by_id(self, event_id: uuid.UUID) -> Event | None:
        return self._store.events.get(event_id)

    async def get_event_by_slug(self, slug: str) -> Event | None:
        return next((e for e in self._store.events.values() if e.slug == slug), None)

    async def create_event(
        self,
        data: dict[str, Any],
        *,
        longitude: float,
        latitude: float,
    ) -> Event:
        now = datetime.now(UTC)
        event = Event(
            id=uuid.uuid4(), location="POINT_STUB", created_at=now, updated_at=now, **data
        )
        self._store.events[event.id] = event
        self._store.event_geoms[event.id] = {"type": "Point", "coordinates": [longitude, latitude]}
        return event

    async def update_event(
        self,
        event: Event,
        updates: dict[str, Any],
        *,
        longitude: float | None = None,
        latitude: float | None = None,
    ) -> Event:
        for k, v in updates.items():
            setattr(event, k, v)
        if longitude is not None and latitude is not None:
            self._store.event_geoms[event.id] = {
                "type": "Point",
                "coordinates": [longitude, latitude],
            }
        event.updated_at = datetime.now(UTC)
        return event

    async def delete_event(self, event: Event) -> None:
        self._store.events.pop(event.id, None)
        self._store.event_geoms.pop(event.id, None)

    # CauseEffects
    async def get_cause_effect_by_id(self, relation_id: uuid.UUID) -> CauseEffect | None:
        return self._store.cause_effects.get(relation_id)

    async def get_cause_effect_pair(
        self,
        cause_event_id: uuid.UUID,
        effect_event_id: uuid.UUID,
    ) -> CauseEffect | None:
        return next(
            (
                ce
                for ce in self._store.cause_effects.values()
                if ce.cause_event_id == cause_event_id and ce.effect_event_id == effect_event_id
            ),
            None,
        )

    async def create_cause_effect(self, data: dict[str, Any]) -> CauseEffect:
        now = datetime.now(UTC)
        ce = CauseEffect(id=uuid.uuid4(), created_at=now, updated_at=now, **data)
        self._store.cause_effects[ce.id] = ce
        return ce

    async def update_cause_effect(
        self, relation: CauseEffect, updates: dict[str, Any]
    ) -> CauseEffect:
        for k, v in updates.items():
            setattr(relation, k, v)
        relation.updated_at = datetime.now(UTC)
        return relation

    async def delete_cause_effect(self, relation: CauseEffect) -> None:
        self._store.cause_effects.pop(relation.id, None)

    # Routes
    async def get_route_by_id(self, route_id: uuid.UUID) -> Route | None:
        return self._store.routes.get(route_id)

    async def create_route(self, data: dict[str, Any], *, coordinates: list[list[float]]) -> Route:
        now = datetime.now(UTC)
        route = Route(
            id=uuid.uuid4(), geom="LINESTRING_STUB", created_at=now, updated_at=now, **data
        )
        self._store.routes[route.id] = route
        self._store.route_geoms[route.id] = {"type": "LineString", "coordinates": coordinates}
        return route

    async def update_route(
        self,
        route: Route,
        updates: dict[str, Any],
        *,
        coordinates: list[list[float]] | None = None,
    ) -> Route:
        for k, v in updates.items():
            setattr(route, k, v)
        if coordinates is not None:
            self._store.route_geoms[route.id] = {"type": "LineString", "coordinates": coordinates}
        route.updated_at = datetime.now(UTC)
        return route

    async def delete_route(self, route: Route) -> None:
        self._store.routes.pop(route.id, None)
        self._store.route_geoms.pop(route.id, None)

    # StoryMaps & StorySteps
    async def get_story_map_by_id(self, story_map_id: uuid.UUID) -> StoryMap | None:
        return self._store.story_maps.get(story_map_id)

    async def get_story_map_by_slug(self, slug: str) -> StoryMap | None:
        return next((sm for sm in self._store.story_maps.values() if sm.slug == slug), None)

    async def create_story_map(self, data: dict[str, Any]) -> StoryMap:
        now = datetime.now(UTC)
        story = StoryMap(id=uuid.uuid4(), created_at=now, updated_at=now, **data)
        story.steps = []
        self._store.story_maps[story.id] = story
        return story

    async def update_story_map(self, story: StoryMap, updates: dict[str, Any]) -> StoryMap:
        for k, v in updates.items():
            setattr(story, k, v)
        story.updated_at = datetime.now(UTC)
        return story

    async def delete_story_map(self, story: StoryMap) -> None:
        self._store.story_maps.pop(story.id, None)

    async def get_story_step_by_id(self, step_id: uuid.UUID) -> StoryStep | None:
        return self._store.story_steps.get(step_id)

    async def create_story_step(self, data: dict[str, Any]) -> StoryStep:
        now = datetime.now(UTC)
        step = StoryStep(id=uuid.uuid4(), created_at=now, updated_at=now, **data)
        self._store.story_steps[step.id] = step
        story = self._store.story_maps.get(step.story_map_id)
        if story is not None:
            story.steps.append(step)
        return step

    async def update_story_step(self, step: StoryStep, updates: dict[str, Any]) -> StoryStep:
        for k, v in updates.items():
            setattr(step, k, v)
        step.updated_at = datetime.now(UTC)
        return step

    async def delete_story_step(self, step: StoryStep) -> None:
        self._store.story_steps.pop(step.id, None)

    # PostGIS Border Validation & Import (simulated via Shapely GEOS)
    async def validate_border_geometry(
        self,
        *,
        multipolygon_geojson: dict[str, Any],
        auto_fix: bool = False,
    ) -> PostGISValidationResult:
        geom = shape(multipolygon_geojson)
        original_is_valid = bool(geom.is_valid)
        reason = None if original_is_valid else explain_validity(geom)

        if original_is_valid:
            multi = _extract_multipolygon(geom)
            return PostGISValidationResult(
                original_is_valid=True,
                is_valid=True,
                was_fixed=False,
                reason=None,
                area_km2=_approx_area_km2(multi),
                normalized_geojson=mapping(multi) if multi else multipolygon_geojson,
            )

        if not auto_fix:
            return PostGISValidationResult(
                original_is_valid=False,
                is_valid=False,
                was_fixed=False,
                reason=reason,
                area_km2=0.0,
                normalized_geojson=multipolygon_geojson,
            )

        repaired_raw = make_valid(geom)
        repaired_multi = _extract_multipolygon(repaired_raw)
        final_valid = bool(repaired_multi is not None and repaired_multi.is_valid)
        return PostGISValidationResult(
            original_is_valid=False,
            is_valid=final_valid,
            was_fixed=final_valid,
            reason=reason,
            area_km2=_approx_area_km2(repaired_multi) if repaired_multi else 0.0,
            normalized_geojson=mapping(repaired_multi) if repaired_multi else None,
        )

    async def create_border(
        self,
        *,
        state_id: uuid.UUID,
        valid_from_year: int,
        valid_to_year: int,
        multipolygon_geojson: dict[str, Any],
        area_km2: float,
        source_note: str | None,
    ) -> Border:
        now = datetime.now(UTC)
        border = Border(
            id=uuid.uuid4(),
            state_id=state_id,
            valid_from_year=valid_from_year,
            valid_to_year=valid_to_year,
            geom="MULTIPOLYGON_STUB",
            area_km2=area_km2,
            source_note=source_note,
            created_at=now,
            updated_at=now,
        )
        self._store.borders[border.id] = border
        self._store.border_geoms[border.id] = multipolygon_geojson
        return border

    # Bulk Export
    async def export_dataset(self) -> dict[str, Any]:
        return {
            "states": [
                {
                    "id": str(s.id),
                    "name": s.name,
                    "slug": s.slug,
                    "short_summary": s.short_summary,
                    "capital_name": s.capital_name,
                    "founding_year": s.founding_year,
                    "dissolution_year": s.dissolution_year,
                    "color_hex": s.color_hex,
                    "region_tag": s.region_tag,
                }
                for s in self._store.states.values()
            ],
            "rulers": [
                {
                    "id": str(r.id),
                    "state_id": str(r.state_id),
                    "name": r.name,
                    "title": r.title,
                    "reign_start_year": r.reign_start_year,
                    "reign_end_year": r.reign_end_year,
                }
                for r in self._store.rulers.values()
            ],
            "borders": [
                {
                    "id": str(b.id),
                    "state_id": str(b.state_id),
                    "valid_from_year": b.valid_from_year,
                    "valid_to_year": b.valid_to_year,
                    "area_km2": b.area_km2,
                    "source_note": b.source_note,
                    "geometry": self._store.border_geoms.get(b.id),
                }
                for b in self._store.borders.values()
            ],
            "events": [
                {
                    "id": str(e.id),
                    "title": e.title,
                    "slug": e.slug,
                    "event_year": e.event_year,
                    "event_date_label": e.event_date_label,
                    "event_type": e.event_type,
                    "summary": e.summary,
                    "importance_level": e.importance_level,
                    "geometry": self._store.event_geoms.get(e.id),
                }
                for e in self._store.events.values()
            ],
            "cause_effects": [],
            "routes": [
                {
                    "id": str(rt.id),
                    "name": rt.name,
                    "route_type": rt.route_type,
                    "valid_from_year": rt.valid_from_year,
                    "valid_to_year": rt.valid_to_year,
                    "state_id": str(rt.state_id) if rt.state_id else None,
                    "summary": rt.summary,
                    "color_hex": rt.color_hex,
                    "geometry": self._store.route_geoms.get(rt.id),
                }
                for rt in self._store.routes.values()
            ],
            "story_maps": [],
            "questions": [
                {
                    "id": str(q.id),
                    "prompt_text": q.prompt_text,
                    "question_type": q.question_type,
                    "year_from": q.year_from,
                    "year_to": q.year_to,
                    "difficulty": q.difficulty,
                    "status": q.status,
                    "options_count": len(q.options),
                }
                for q in self._store.questions.values()
            ],
        }


def _build_test_app(
    store: InMemoryAdminStore,
    current_user: User | None,
) -> Any:
    app = create_app()
    audit_service = AuditService(FakeAuditRepository(store))  # type: ignore[arg-type]
    admin_repo = FakeAdminRepository(store)
    admin_service = AdminService(admin_repo, audit_service)  # type: ignore[arg-type]
    entity_service = AdminEntityService(admin_repo, audit_service)  # type: ignore[arg-type]

    app.dependency_overrides[get_current_user_optional] = lambda: current_user
    app.dependency_overrides[_get_audit_service] = lambda: audit_service
    app.dependency_overrides[_get_admin_service] = lambda: admin_service
    app.dependency_overrides[_get_entity_service] = lambda: entity_service
    return app


# ---------------------------------------------------------------------------
# Sample Geometries
# ---------------------------------------------------------------------------

VALID_ANATOLIA_POLYGON: dict[str, Any] = {
    "type": "Polygon",
    "coordinates": [
        [
            [28.0, 38.0],
            [34.0, 38.0],
            [34.0, 41.0],
            [28.0, 41.0],
            [28.0, 38.0],
        ]
    ],
}

# Bowtie / figure-8 self-intersecting polygon
SELF_INTERSECTING_BOWTIE: dict[str, Any] = {
    "type": "Polygon",
    "coordinates": [
        [
            [28.0, 38.0],
            [32.0, 41.0],
            [32.0, 38.0],
            [28.0, 41.0],
            [28.0, 38.0],
        ]
    ],
}


# ---------------------------------------------------------------------------
# 1. Admin-Only RBAC Tests (401 / 403)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_admin_endpoints_reject_non_admin_roles() -> None:
    store = InMemoryAdminStore()

    # Visitor (unauthenticated) -> 401
    visitor_app = _build_test_app(store, None)
    async with AsyncClient(
        transport=ASGITransport(app=visitor_app), base_url="http://test"
    ) as client:
        resp = await client.get("/api/v1/admin/questions/pending")
        assert resp.status_code == 401

    # Registered user -> 403 across all admin surfaces
    student_app = _build_test_app(store, store.student_user)
    async with AsyncClient(
        transport=ASGITransport(app=student_app), base_url="http://test"
    ) as client:
        for method, path in [
            ("GET", "/api/v1/admin/questions/pending"),
            ("GET", "/api/v1/admin/users"),
            ("GET", "/api/v1/admin/audit-logs"),
            ("GET", "/api/v1/admin/export"),
        ]:
            resp = await client.request(method, path)
            assert resp.status_code == 403, f"Expected 403 for student on {path}"

    # Teacher user -> 403 on admin endpoints
    teacher_app = _build_test_app(store, store.teacher_user)
    async with AsyncClient(
        transport=ASGITransport(app=teacher_app), base_url="http://test"
    ) as client:
        resp_q = await client.get("/api/v1/admin/questions/pending")
        assert resp_q.status_code == 403
        resp_geo = await client.post(
            "/api/v1/admin/borders/validate",
            json={"geojson": VALID_ANATOLIA_POLYGON},
        )
        assert resp_geo.status_code == 403
        resp_state = await client.post(
            "/api/v1/admin/states",
            json={
                "name": "Karaman Beyliği",
                "slug": "karaman-beyligi",
                "short_summary": "Orta Anadolu'da güçlü bir Türkmen beyliği.",
                "founding_year": 1256,
            },
        )
        assert resp_state.status_code == 403


# ---------------------------------------------------------------------------
# 2. Question Review Queue & Audit Log Recording
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_question_review_queue_approval_and_audit_log() -> None:
    store = InMemoryAdminStore()
    app = _build_test_app(store, store.admin_user)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # List pending questions -> only 1 pending
        res_list = await client.get("/api/v1/admin/questions/pending")
        assert res_list.status_code == 200
        body = res_list.json()
        assert body["total"] == 1
        assert body["items"][0]["id"] == str(store.pending_q_id)
        assert body["items"][0]["status"] == "pending"

        # Reject without review_note -> 400
        res_bad_reject = await client.post(
            f"/api/v1/admin/questions/{store.pending_q_id}/review",
            json={"decision": "rejected"},
        )
        assert res_bad_reject.status_code == 400

        # Approve with X-Forwarded-For header to verify SHA-256 ip_hash
        res_approve = await client.post(
            f"/api/v1/admin/questions/{store.pending_q_id}/review",
            json={"decision": "approved", "review_note": "Tarihsel doğruluk onaylandı."},
            headers={"X-Forwarded-For": "203.0.113.42"},
        )
        assert res_approve.status_code == 200
        approved = res_approve.json()
        assert approved["status"] == "approved"
        assert approved["approved_by"] == str(store.admin_user.id)
        assert approved["review_note"] == "Tarihsel doğruluk onaylandı."

        # Pending queue is now empty
        res_list_after = await client.get("/api/v1/admin/questions/pending")
        assert res_list_after.json()["total"] == 0

        # Verify audit_logs entry & SHA-256 IP hash
        res_logs = await client.get(
            "/api/v1/admin/audit-logs",
            params={"entity_type": "question", "action": "question.approved"},
        )
        assert res_logs.status_code == 200
        logs_body = res_logs.json()
        assert logs_body["total"] == 1
        log_entry = logs_body["items"][0]
        assert log_entry["actor_user_id"] == str(store.admin_user.id)
        assert log_entry["entity_id"] == str(store.pending_q_id)
        assert log_entry["ip_hash"] == hashlib.sha256(b"203.0.113.42").hexdigest()
        assert log_entry["diff_json"]["before"]["status"] == "pending"
        assert log_entry["diff_json"]["after"]["status"] == "approved"


# ---------------------------------------------------------------------------
# 3. User Management & Self-Protection
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_user_management_and_self_demotion_lockout_prevention() -> None:
    store = InMemoryAdminStore()
    app = _build_test_app(store, store.admin_user)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # List users with role filter
        res_list = await client.get("/api/v1/admin/users", params={"role": "teacher"})
        assert res_list.status_code == 200
        assert res_list.json()["total"] == 1

        # Admin cannot demote self -> 400
        res_self_role = await client.patch(
            f"/api/v1/admin/users/{store.admin_user.id}",
            json={"role": "teacher"},
        )
        assert res_self_role.status_code == 400

        # Admin cannot deactivate self -> 400
        res_self_inactive = await client.patch(
            f"/api/v1/admin/users/{store.admin_user.id}",
            json={"is_active": False},
        )
        assert res_self_inactive.status_code == 400

        # Admin can promote student to teacher and suspend account
        res_patch = await client.patch(
            f"/api/v1/admin/users/{store.student_user.id}",
            json={"role": "teacher", "is_active": False},
        )
        assert res_patch.status_code == 200
        updated = res_patch.json()
        assert updated["role"] == "teacher"
        assert updated["is_active"] is False

        # Audit log recorded
        assert any(
            log.action == "user.update" and log.entity_id == store.student_user.id
            for log in store.audit_logs
        )


# ---------------------------------------------------------------------------
# 4. Entity CRUD & Audit Trail
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_admin_entity_crud_and_audit_trails() -> None:
    store = InMemoryAdminStore()
    app = _build_test_app(store, store.admin_user)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create State (with XSS payload in full_description to verify sanitization)
        res_state = await client.post(
            "/api/v1/admin/states",
            json={
                "name": "Safevi Devleti",
                "slug": "safevi-devleti",
                "short_summary": "1501'de Tebriz merkezli kurulan devlet.",
                "full_description": "<p>Tarihçe</p><script>alert(1)</script>",
                "capital_name": "Tebriz",
                "founding_year": 1501,
                "dissolution_year": 1736,
            },
        )
        assert res_state.status_code == 201
        state_data = res_state.json()
        assert "<script>" not in (state_data["full_description"] or "")
        new_state_id = state_data["id"]

        # Create Ruler under new state
        res_ruler = await client.post(
            "/api/v1/admin/rulers",
            json={
                "state_id": new_state_id,
                "name": "Şah İsmail",
                "title": "Şah",
                "reign_start_year": 1501,
                "reign_end_year": 1524,
            },
        )
        assert res_ruler.status_code == 201

        # Create 2 Events & Cause-Effect relation
        res_e1 = await client.post(
            "/api/v1/admin/events",
            json={
                "title": "Çaldıran Seferi Hazırlığı",
                "slug": "caldiran-seferi-hazirligi",
                "event_year": 1514,
                "event_type": "crisis",
                "summary": "Doğu Anadolu sınırındaki siyasi gerilim.",
                "latitude": 39.1,
                "longitude": 43.9,
            },
        )
        assert res_e1.status_code == 201
        e1_id = res_e1.json()["id"]

        res_e2 = await client.post(
            "/api/v1/admin/events",
            json={
                "title": "Çaldıran Muharebesi",
                "slug": "caldiran-muharebesi",
                "event_year": 1514,
                "event_type": "battle",
                "summary": "Osmanlı-Safevi karşılaşması.",
                "latitude": 39.14,
                "longitude": 44.38,
            },
        )
        assert res_e2.status_code == 201
        e2_id = res_e2.json()["id"]

        res_ce = await client.post(
            "/api/v1/admin/cause-effects",
            json={
                "cause_event_id": e1_id,
                "effect_event_id": e2_id,
                "relation_type": "trigger",
                "explanation": "Sınır gerilimi doğrudan muharebeyi tetikledi.",
                "strength": 5,
            },
        )
        assert res_ce.status_code == 201

        # Create Route
        res_route = await client.post(
            "/api/v1/admin/routes",
            json={
                "name": "Tebriz İpek Yolu Hattı",
                "route_type": "trade",
                "valid_from_year": 1501,
                "valid_to_year": 1600,
                "state_id": new_state_id,
                "coordinates": [[38.0, 39.5], [44.0, 38.5], [46.3, 38.08]],
            },
        )
        assert res_route.status_code == 201

        # Create StoryMap & Step
        res_story = await client.post(
            "/api/v1/admin/story-maps",
            json={
                "title": "16. Yüzyılda Doğu Politikası",
                "slug": "16-yuzyilda-dogu-politikasi",
                "era_label": "1500–1600",
                "is_published": True,
            },
        )
        assert res_story.status_code == 201
        story_id = res_story.json()["id"]

        res_step = await client.post(
            f"/api/v1/admin/story-maps/{story_id}/steps",
            json={
                "step_order": 1,
                "target_year": 1514,
                "title": "Çaldıran'a Giden Yol",
                "narration_md": "Anlatı metni <script>evil()</script>",
            },
        )
        assert res_step.status_code == 201
        assert "<script>" not in res_step.json()["narration_md"]

        # Update & Delete State
        res_upd = await client.patch(
            f"/api/v1/admin/states/{new_state_id}",
            json={"capital_name": "İsfahan"},
        )
        assert res_upd.status_code == 200
        assert res_upd.json()["capital_name"] == "İsfahan"

        res_del = await client.delete(f"/api/v1/admin/states/{new_state_id}")
        assert res_del.status_code == 200
        assert res_del.json()["deleted"] is True

        recorded_actions = {log.action for log in store.audit_logs}
        assert {
            "state.create",
            "state.update",
            "state.delete",
            "ruler.create",
            "event.create",
            "cause_effect.create",
            "route.create",
            "story_map.create",
            "story_step.create",
        }.issubset(recorded_actions)


# ---------------------------------------------------------------------------
# 5. GeoJSON Border Validation, ST_MakeValid Repair & 5 MB Limit Tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_geojson_validation_self_intersecting_repair_and_import() -> None:
    store = InMemoryAdminStore()
    app = _build_test_app(store, store.admin_user)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1) Valid Polygon -> is_valid=True, area_km2 > 0
        res_valid = await client.post(
            "/api/v1/admin/borders/validate",
            json={"geojson": VALID_ANATOLIA_POLYGON},
        )
        assert res_valid.status_code == 200
        valid_body = res_valid.json()
        assert valid_body["is_valid"] is True
        assert valid_body["original_is_valid"] is True
        assert valid_body["was_fixed"] is False
        assert valid_body["area_km2"] > 100000.0
        assert valid_body["geometry_type"] == "MultiPolygon"
        assert valid_body["bbox"] == [28.0, 38.0, 34.0, 41.0]

        # 2) Self-intersecting bowtie WITHOUT auto_fix -> is_valid=False + ST_MakeValid warning
        res_broken = await client.post(
            "/api/v1/admin/borders/validate",
            json={"geojson": SELF_INTERSECTING_BOWTIE, "auto_fix": False},
        )
        assert res_broken.status_code == 200
        broken_body = res_broken.json()
        assert broken_body["is_valid"] is False
        assert broken_body["original_is_valid"] is False
        assert broken_body["was_fixed"] is False
        assert broken_body["reason"] is not None
        assert any("ST_MakeValid" in w for w in broken_body["warnings"])

        # Import broken without auto_fix -> 422
        res_import_fail = await client.post(
            "/api/v1/admin/borders/import",
            json={
                "state_id": str(store.state_id),
                "valid_from_year": 1453,
                "valid_to_year": 1481,
                "auto_fix": False,
                "geojson": SELF_INTERSECTING_BOWTIE,
            },
        )
        assert res_import_fail.status_code == 422

        # 3) Self-intersecting bowtie WITH auto_fix=True -> repaired via ST_MakeValid
        res_fixed = await client.post(
            "/api/v1/admin/borders/validate",
            json={"geojson": SELF_INTERSECTING_BOWTIE, "auto_fix": True},
        )
        assert res_fixed.status_code == 200
        fixed_body = res_fixed.json()
        assert fixed_body["original_is_valid"] is False
        assert fixed_body["is_valid"] is True
        assert fixed_body["was_fixed"] is True
        assert fixed_body["area_km2"] > 0

        # 4) Import with auto_fix=True -> 201 Created + audit_logs
        res_import_ok = await client.post(
            "/api/v1/admin/borders/import",
            json={
                "state_id": str(store.state_id),
                "valid_from_year": 1453,
                "valid_to_year": 1481,
                "source_note": "Fatih dönemi sınır testi",
                "auto_fix": True,
                "geojson": SELF_INTERSECTING_BOWTIE,
            },
        )
        assert res_import_ok.status_code == 201
        imp = res_import_ok.json()
        assert imp["was_fixed"] is True
        assert imp["area_km2"] > 0
        assert any(log.action == "border.import" for log in store.audit_logs)

        # 5) Unsupported geometry type (Point) -> 422
        res_point = await client.post(
            "/api/v1/admin/borders/validate",
            json={"geojson": {"type": "Point", "coordinates": [29.0, 41.0]}},
        )
        assert res_point.status_code == 422

        # 6) Out-of-range coordinates (lng=210) -> 422
        res_oob = await client.post(
            "/api/v1/admin/borders/validate",
            json={
                "geojson": {
                    "type": "Polygon",
                    "coordinates": [[[210.0, 38.0], [34.0, 38.0], [34.0, 41.0], [210.0, 38.0]]],
                }
            },
        )
        assert res_oob.status_code == 422


@pytest.mark.asyncio
async def test_geojson_payload_over_5mb_returns_413() -> None:
    store = InMemoryAdminStore()
    app = _build_test_app(store, store.admin_user)

    # Build a raw JSON payload strictly larger than 5 MB
    oversized_padding = "x" * (MAX_GEOJSON_PAYLOAD_BYTES + 1024)
    raw_body = json.dumps({"geojson": VALID_ANATOLIA_POLYGON, "pad": oversized_padding}).encode(
        "utf-8"
    )
    assert len(raw_body) > MAX_GEOJSON_PAYLOAD_BYTES

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res_val = await client.post(
            "/api/v1/admin/borders/validate",
            content=raw_body,
            headers={"Content-Type": "application/json"},
        )
        assert res_val.status_code == 413

        res_imp = await client.post(
            "/api/v1/admin/borders/import",
            content=raw_body,
            headers={"Content-Type": "application/json"},
        )
        assert res_imp.status_code == 413


# ---------------------------------------------------------------------------
# 6. Bulk JSON & GeoJSON Export
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_admin_bulk_export_json_and_geojson() -> None:
    store = InMemoryAdminStore()
    app = _build_test_app(store, store.admin_user)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Import one border so geojson export has at least 1 feature
        await client.post(
            "/api/v1/admin/borders/import",
            json={
                "state_id": str(store.state_id),
                "valid_from_year": 1453,
                "valid_to_year": 1500,
                "geojson": VALID_ANATOLIA_POLYGON,
            },
        )

        res_json = await client.get("/api/v1/admin/export", params={"format": "json"})
        assert res_json.status_code == 200
        assert "kronoharita_export.json" in res_json.headers.get("content-disposition", "")
        json_data = res_json.json()
        assert json_data["format"] == "json"
        assert json_data["counts"]["states"] == 1
        assert json_data["counts"]["borders"] == 1

        res_geojson = await client.get("/api/v1/admin/export", params={"format": "geojson"})
        assert res_geojson.status_code == 200
        assert "application/geo+json" in res_geojson.headers.get("content-type", "")
        fc = res_geojson.json()
        assert fc["type"] == "FeatureCollection"
        assert len(fc["features"]) == 1
        assert fc["features"][0]["properties"]["layer"] == "border"
