"""Repository for Admin Studio: review queue, users, entity CRUD, PostGIS borders, and export."""

from __future__ import annotations

import json
import uuid
from dataclasses import dataclass
from typing import Any

from geoalchemy2.functions import (
    ST_Area,
    ST_AsGeoJSON,
    ST_CollectionExtract,
    ST_GeomFromGeoJSON,
    ST_IsValid,
    ST_IsValidReason,
    ST_MakeValid,
    ST_Multi,
    ST_SetSRID,
)
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.geography import Border, CauseEffect, Event, Route, Ruler, State
from app.models.quiz import Question
from app.models.story import StoryMap, StoryStep
from app.models.user import User


@dataclass(frozen=True)
class PostGISValidationResult:
    """Result returned by PostGIS ST_IsValid / ST_MakeValid / ST_Area evaluation."""

    original_is_valid: bool
    is_valid: bool
    was_fixed: bool
    reason: str | None
    area_km2: float
    normalized_geojson: dict[str, Any] | None


class AdminRepository:
    """Data-access layer for administrative operations and PostGIS border validation."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def commit(self) -> None:
        """Commit the current database transaction."""
        await self._db.commit()

    # ------------------------------------------------------------------
    # 8.2 Question Review Queue
    # ------------------------------------------------------------------

    async def list_pending_questions(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[int, list[Question]]:
        """Return total count and paginated pending questions with options."""
        count_stmt = select(func.count()).select_from(Question).where(Question.status == "pending")
        total = int((await self._db.execute(count_stmt)).scalar_one() or 0)

        stmt = (
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.status == "pending")
            .order_by(Question.created_at.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = list((await self._db.execute(stmt)).scalars().all())
        return total, rows

    async def get_question_by_id(self, question_id: uuid.UUID) -> Question | None:
        """Fetch a question with its options by ID."""
        stmt = (
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.id == question_id)
        )
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def review_question(
        self,
        *,
        question: Question,
        decision: str,
        review_note: str | None,
        admin_id: uuid.UUID,
    ) -> Question:
        """Persist approval or rejection decision on a question."""
        question.status = decision
        question.review_note = review_note
        question.approved_by = admin_id if decision == "approved" else None
        await self._db.flush()
        return question

    # ------------------------------------------------------------------
    # 8.3 User Management
    # ------------------------------------------------------------------

    async def list_users(
        self,
        *,
        role: str | None = None,
        is_active: bool | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> tuple[int, list[User]]:
        """Return paginated users filtered by role, active status, and text query."""
        filters = []
        if role:
            filters.append(User.role == role)
        if is_active is not None:
            filters.append(User.is_active == is_active)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    User.full_name.ilike(pattern),
                    User.email.ilike(pattern),
                )
            )

        count_stmt = select(func.count()).select_from(User)
        if filters:
            count_stmt = count_stmt.where(*filters)
        total = int((await self._db.execute(count_stmt)).scalar_one() or 0)

        stmt = (
            select(User)
            .where(*filters)
            .order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = list((await self._db.execute(stmt)).scalars().all())
        return total, rows

    async def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        """Fetch a single user by UUID."""
        stmt = select(User).where(User.id == user_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def update_user(
        self,
        *,
        user: User,
        role: str | None = None,
        is_active: bool | None = None,
    ) -> User:
        """Update role and/or active flag on a user."""
        if role is not None:
            user.role = role
        if is_active is not None:
            user.is_active = is_active
        await self._db.flush()
        return user

    # ------------------------------------------------------------------
    # 8.4 Entity CRUD: States
    # ------------------------------------------------------------------

    async def get_state_by_id(self, state_id: uuid.UUID) -> State | None:
        stmt = select(State).where(State.id == state_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def get_state_by_slug(self, slug: str) -> State | None:
        stmt = select(State).where(State.slug == slug)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_state(self, data: dict[str, Any]) -> State:
        state = State(**data)
        self._db.add(state)
        await self._db.flush()
        return state

    async def update_state(self, state: State, updates: dict[str, Any]) -> State:
        for key, value in updates.items():
            setattr(state, key, value)
        await self._db.flush()
        return state

    async def delete_state(self, state: State) -> None:
        await self._db.delete(state)
        await self._db.flush()

    # ------------------------------------------------------------------
    # 8.4 Entity CRUD: Rulers
    # ------------------------------------------------------------------

    async def get_ruler_by_id(self, ruler_id: uuid.UUID) -> Ruler | None:
        stmt = select(Ruler).where(Ruler.id == ruler_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_ruler(self, data: dict[str, Any]) -> Ruler:
        ruler = Ruler(**data)
        self._db.add(ruler)
        await self._db.flush()
        return ruler

    async def update_ruler(self, ruler: Ruler, updates: dict[str, Any]) -> Ruler:
        for key, value in updates.items():
            setattr(ruler, key, value)
        await self._db.flush()
        return ruler

    async def delete_ruler(self, ruler: Ruler) -> None:
        await self._db.delete(ruler)
        await self._db.flush()

    # ------------------------------------------------------------------
    # 8.4 Entity CRUD: Events
    # ------------------------------------------------------------------

    async def get_event_by_id(self, event_id: uuid.UUID) -> Event | None:
        stmt = select(Event).where(Event.id == event_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def get_event_by_slug(self, slug: str) -> Event | None:
        stmt = select(Event).where(Event.slug == slug)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_event(
        self,
        data: dict[str, Any],
        *,
        longitude: float,
        latitude: float,
    ) -> Event:
        point_geojson = json.dumps({"type": "Point", "coordinates": [longitude, latitude]})
        event = Event(
            **data,
            location=ST_SetSRID(ST_GeomFromGeoJSON(point_geojson), 4326),
        )
        self._db.add(event)
        await self._db.flush()
        return event

    async def update_event(
        self,
        event: Event,
        updates: dict[str, Any],
        *,
        longitude: float | None = None,
        latitude: float | None = None,
    ) -> Event:
        for key, value in updates.items():
            setattr(event, key, value)
        if longitude is not None and latitude is not None:
            point_geojson = json.dumps({"type": "Point", "coordinates": [longitude, latitude]})
            event.location = ST_SetSRID(ST_GeomFromGeoJSON(point_geojson), 4326)
        await self._db.flush()
        return event

    async def delete_event(self, event: Event) -> None:
        await self._db.delete(event)
        await self._db.flush()

    # ------------------------------------------------------------------
    # 8.4 Entity CRUD: Cause-Effect Relations
    # ------------------------------------------------------------------

    async def get_cause_effect_by_id(self, relation_id: uuid.UUID) -> CauseEffect | None:
        stmt = select(CauseEffect).where(CauseEffect.id == relation_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def get_cause_effect_pair(
        self,
        cause_event_id: uuid.UUID,
        effect_event_id: uuid.UUID,
    ) -> CauseEffect | None:
        stmt = select(CauseEffect).where(
            CauseEffect.cause_event_id == cause_event_id,
            CauseEffect.effect_event_id == effect_event_id,
        )
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_cause_effect(self, data: dict[str, Any]) -> CauseEffect:
        relation = CauseEffect(**data)
        self._db.add(relation)
        await self._db.flush()
        return relation

    async def update_cause_effect(
        self,
        relation: CauseEffect,
        updates: dict[str, Any],
    ) -> CauseEffect:
        for key, value in updates.items():
            setattr(relation, key, value)
        await self._db.flush()
        return relation

    async def delete_cause_effect(self, relation: CauseEffect) -> None:
        await self._db.delete(relation)
        await self._db.flush()

    # ------------------------------------------------------------------
    # 8.4 Entity CRUD: Routes
    # ------------------------------------------------------------------

    async def get_route_by_id(self, route_id: uuid.UUID) -> Route | None:
        stmt = select(Route).where(Route.id == route_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_route(
        self,
        data: dict[str, Any],
        *,
        coordinates: list[list[float]],
    ) -> Route:
        line_geojson = json.dumps({"type": "LineString", "coordinates": coordinates})
        route = Route(
            **data,
            geom=ST_SetSRID(ST_GeomFromGeoJSON(line_geojson), 4326),
        )
        self._db.add(route)
        await self._db.flush()
        return route

    async def update_route(
        self,
        route: Route,
        updates: dict[str, Any],
        *,
        coordinates: list[list[float]] | None = None,
    ) -> Route:
        for key, value in updates.items():
            setattr(route, key, value)
        if coordinates is not None:
            line_geojson = json.dumps({"type": "LineString", "coordinates": coordinates})
            route.geom = ST_SetSRID(ST_GeomFromGeoJSON(line_geojson), 4326)
        await self._db.flush()
        return route

    async def delete_route(self, route: Route) -> None:
        await self._db.delete(route)
        await self._db.flush()

    # ------------------------------------------------------------------
    # 8.4 Entity CRUD: StoryMaps & StorySteps
    # ------------------------------------------------------------------

    async def get_story_map_by_id(self, story_map_id: uuid.UUID) -> StoryMap | None:
        stmt = (
            select(StoryMap)
            .options(selectinload(StoryMap.steps))
            .where(StoryMap.id == story_map_id)
        )
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def get_story_map_by_slug(self, slug: str) -> StoryMap | None:
        stmt = select(StoryMap).where(StoryMap.slug == slug)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_story_map(self, data: dict[str, Any]) -> StoryMap:
        story = StoryMap(**data)
        self._db.add(story)
        await self._db.flush()
        return story

    async def update_story_map(self, story: StoryMap, updates: dict[str, Any]) -> StoryMap:
        for key, value in updates.items():
            setattr(story, key, value)
        await self._db.flush()
        return story

    async def delete_story_map(self, story: StoryMap) -> None:
        await self._db.delete(story)
        await self._db.flush()

    async def get_story_step_by_id(self, step_id: uuid.UUID) -> StoryStep | None:
        stmt = select(StoryStep).where(StoryStep.id == step_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create_story_step(self, data: dict[str, Any]) -> StoryStep:
        step = StoryStep(**data)
        self._db.add(step)
        await self._db.flush()
        return step

    async def update_story_step(self, step: StoryStep, updates: dict[str, Any]) -> StoryStep:
        for key, value in updates.items():
            setattr(step, key, value)
        await self._db.flush()
        return step

    async def delete_story_step(self, step: StoryStep) -> None:
        await self._db.delete(step)
        await self._db.flush()

    # ------------------------------------------------------------------
    # 8.5 PostGIS Border Validation & Import
    # ------------------------------------------------------------------

    async def validate_border_geometry(
        self,
        *,
        multipolygon_geojson: dict[str, Any],
        auto_fix: bool = False,
    ) -> PostGISValidationResult:
        """Evaluate ST_IsValid / ST_IsValidReason, optionally repair, and compute area_km2."""
        raw_str = json.dumps(multipolygon_geojson)
        raw_geom = ST_SetSRID(ST_GeomFromGeoJSON(raw_str), 4326)
        multi_raw = ST_Multi(raw_geom)

        check_stmt = select(
            ST_IsValid(multi_raw).label("is_valid"),
            ST_IsValidReason(multi_raw).label("reason"),
        )
        check_row = (await self._db.execute(check_stmt)).one()
        original_is_valid = bool(check_row.is_valid)
        reason = str(check_row.reason) if check_row.reason else None

        was_fixed = False
        if original_is_valid:
            target_geom = multi_raw
        elif auto_fix:
            repaired = ST_Multi(ST_CollectionExtract(ST_MakeValid(multi_raw), 3))
            target_geom = repaired
            was_fixed = True
        else:
            # Compute approximate area on original geometry if possible, else 0.0
            return PostGISValidationResult(
                original_is_valid=False,
                is_valid=False,
                was_fixed=False,
                reason=reason,
                area_km2=0.0,
                normalized_geojson=multipolygon_geojson,
            )

        metrics_stmt = select(
            ST_IsValid(target_geom).label("final_valid"),
            (ST_Area(func.geography(target_geom)) / 1_000_000.0).label("area_km2"),
            ST_AsGeoJSON(target_geom).label("geojson_str"),
        )
        metrics_row = (await self._db.execute(metrics_stmt)).one()
        final_valid = bool(metrics_row.final_valid)
        area_km2 = round(float(metrics_row.area_km2 or 0.0), 2)
        normalized_geojson = (
            json.loads(metrics_row.geojson_str) if metrics_row.geojson_str else None
        )

        return PostGISValidationResult(
            original_is_valid=original_is_valid,
            is_valid=final_valid,
            was_fixed=was_fixed and final_valid,
            reason=None if final_valid and not was_fixed else reason,
            area_km2=area_km2,
            normalized_geojson=normalized_geojson,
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
        """Persist a validated MultiPolygon border into PostGIS."""
        raw_str = json.dumps(multipolygon_geojson)
        border = Border(
            state_id=state_id,
            valid_from_year=valid_from_year,
            valid_to_year=valid_to_year,
            geom=ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(raw_str), 4326)),
            area_km2=area_km2,
            source_note=source_note,
        )
        self._db.add(border)
        await self._db.flush()
        return border

    # ------------------------------------------------------------------
    # 8.6 Bulk Export
    # ------------------------------------------------------------------

    async def export_dataset(self) -> dict[str, Any]:
        """Load core historical entities and geometries for JSON / GeoJSON backup export."""
        states = list(
            (await self._db.execute(select(State).order_by(State.founding_year))).scalars().all()
        )
        rulers = list(
            (await self._db.execute(select(Ruler).order_by(Ruler.reign_start_year))).scalars().all()
        )
        cause_effects = list((await self._db.execute(select(CauseEffect))).scalars().all())
        story_maps = list(
            (
                await self._db.execute(
                    select(StoryMap)
                    .options(selectinload(StoryMap.steps))
                    .order_by(StoryMap.created_at)
                )
            )
            .scalars()
            .all()
        )
        questions = list(
            (
                await self._db.execute(
                    select(Question)
                    .options(selectinload(Question.options))
                    .order_by(Question.created_at)
                )
            )
            .scalars()
            .all()
        )

        border_stmt = select(
            Border.id,
            Border.state_id,
            Border.valid_from_year,
            Border.valid_to_year,
            Border.area_km2,
            Border.source_note,
            ST_AsGeoJSON(Border.geom).label("geojson"),
        ).order_by(Border.valid_from_year)
        border_rows = list((await self._db.execute(border_stmt)).all())

        event_stmt = select(
            Event.id,
            Event.title,
            Event.slug,
            Event.event_year,
            Event.event_date_label,
            Event.event_type,
            Event.summary,
            Event.importance_level,
            ST_AsGeoJSON(Event.location).label("geojson"),
        ).order_by(Event.event_year)
        event_rows = list((await self._db.execute(event_stmt)).all())

        route_stmt = select(
            Route.id,
            Route.name,
            Route.route_type,
            Route.valid_from_year,
            Route.valid_to_year,
            Route.state_id,
            Route.summary,
            Route.color_hex,
            ST_AsGeoJSON(Route.geom).label("geojson"),
        ).order_by(Route.valid_from_year)
        route_rows = list((await self._db.execute(route_stmt)).all())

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
                for s in states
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
                for r in rulers
            ],
            "borders": [
                {
                    "id": str(b.id),
                    "state_id": str(b.state_id),
                    "valid_from_year": b.valid_from_year,
                    "valid_to_year": b.valid_to_year,
                    "area_km2": b.area_km2,
                    "source_note": b.source_note,
                    "geometry": json.loads(b.geojson) if b.geojson else None,
                }
                for b in border_rows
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
                    "geometry": json.loads(e.geojson) if e.geojson else None,
                }
                for e in event_rows
            ],
            "cause_effects": [
                {
                    "id": str(ce.id),
                    "cause_event_id": str(ce.cause_event_id),
                    "effect_event_id": str(ce.effect_event_id),
                    "relation_type": ce.relation_type,
                    "explanation": ce.explanation,
                    "strength": ce.strength,
                }
                for ce in cause_effects
            ],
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
                    "geometry": json.loads(rt.geojson) if rt.geojson else None,
                }
                for rt in route_rows
            ],
            "story_maps": [
                {
                    "id": str(sm.id),
                    "title": sm.title,
                    "slug": sm.slug,
                    "era_label": sm.era_label,
                    "is_published": sm.is_published,
                    "steps": [
                        {
                            "id": str(st.id),
                            "step_order": st.step_order,
                            "target_year": st.target_year,
                            "title": st.title,
                        }
                        for st in sm.steps
                    ],
                }
                for sm in story_maps
            ],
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
                for q in questions
            ],
        }
