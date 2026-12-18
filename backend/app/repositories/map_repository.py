"""PostGIS spatial, temporal, detail, and pg_trgm search repository."""

from __future__ import annotations

import json
import uuid
from typing import Any

from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.geography import Border, CauseEffect, Event, EventState, Route, Ruler, State
from app.models.story import StoryMap


def _escape_like(value: str) -> str:
    """Escape LIKE/ILIKE wildcards safely for parameterized queries."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _parse_uuid_or_none(identifier: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(identifier)
    except ValueError:
        return None


class MapRepository:
    """Async SQLAlchemy + PostGIS repository for map, detail, search, and timeline."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_borders_for_year(
        self,
        *,
        year: int,
        tolerance: float,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch active borders for a given year, simplified by zoom tolerance."""
        simplified_geom = func.ST_SimplifyPreserveTopology(Border.geom, tolerance)
        stmt = (
            select(
                Border.id.label("border_id"),
                Border.state_id,
                Border.valid_from_year,
                Border.valid_to_year,
                Border.area_km2,
                State.name.label("state_name"),
                State.slug.label("state_slug"),
                State.color_hex,
                State.capital_name,
                State.region_tag,
                func.ST_AsGeoJSON(simplified_geom).label("geojson"),
            )
            .join(State, Border.state_id == State.id)
            .where(Border.valid_from_year <= year, Border.valid_to_year >= year)
            .order_by(State.name.asc())
        )
        if bbox is not None:
            envelope = func.ST_MakeEnvelope(bbox[0], bbox[1], bbox[2], bbox[3], 4326)
            stmt = stmt.where(func.ST_Intersects(Border.geom, envelope))

        rows = (await self._db.execute(stmt)).mappings().all()
        return [
            {
                "border_id": str(row["border_id"]),
                "state_id": str(row["state_id"]),
                "state_name": row["state_name"],
                "state_slug": row["state_slug"],
                "color_hex": row["color_hex"],
                "capital_name": row["capital_name"],
                "region_tag": row["region_tag"],
                "valid_from_year": row["valid_from_year"],
                "valid_to_year": row["valid_to_year"],
                "area_km2": float(row["area_km2"] or 0.0),
                "geometry": json.loads(row["geojson"]),
            }
            for row in rows
            if row["geojson"] is not None
        ]

    async def get_events_for_year_window(
        self,
        *,
        year: int,
        window: int,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch historical events within [year - window, year + window]."""
        stmt = (
            select(
                Event.id.label("event_id"),
                Event.title,
                Event.slug,
                Event.event_year,
                Event.event_date_label,
                Event.event_type,
                Event.summary,
                Event.importance_level,
                func.ST_AsGeoJSON(Event.location).label("geojson"),
            )
            .where(Event.event_year.between(year - window, year + window))
            .order_by(Event.importance_level.desc(), Event.event_year.asc())
        )
        if bbox is not None:
            envelope = func.ST_MakeEnvelope(bbox[0], bbox[1], bbox[2], bbox[3], 4326)
            stmt = stmt.where(func.ST_Intersects(Event.location, envelope))

        rows = (await self._db.execute(stmt)).mappings().all()
        return [
            {
                "event_id": str(row["event_id"]),
                "title": row["title"],
                "slug": row["slug"],
                "event_year": row["event_year"],
                "event_date_label": row["event_date_label"],
                "event_type": row["event_type"],
                "summary": row["summary"],
                "importance_level": row["importance_level"],
                "geometry": json.loads(row["geojson"]),
            }
            for row in rows
            if row["geojson"] is not None
        ]

    async def get_routes_for_year(
        self,
        *,
        year: int,
        tolerance: float,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch active routes for a given year, simplified by zoom tolerance."""
        simplified_geom = func.ST_SimplifyPreserveTopology(Route.geom, tolerance)
        stmt = (
            select(
                Route.id.label("route_id"),
                Route.name,
                Route.route_type,
                Route.valid_from_year,
                Route.valid_to_year,
                Route.state_id,
                Route.summary,
                Route.color_hex,
                func.ST_AsGeoJSON(simplified_geom).label("geojson"),
            )
            .where(Route.valid_from_year <= year, Route.valid_to_year >= year)
            .order_by(Route.name.asc())
        )
        if bbox is not None:
            envelope = func.ST_MakeEnvelope(bbox[0], bbox[1], bbox[2], bbox[3], 4326)
            stmt = stmt.where(func.ST_Intersects(Route.geom, envelope))

        rows = (await self._db.execute(stmt)).mappings().all()
        return [
            {
                "route_id": str(row["route_id"]),
                "name": row["name"],
                "route_type": row["route_type"],
                "valid_from_year": row["valid_from_year"],
                "valid_to_year": row["valid_to_year"],
                "state_id": str(row["state_id"]) if row["state_id"] else None,
                "summary": row["summary"],
                "color_hex": row["color_hex"],
                "geometry": json.loads(row["geojson"]),
            }
            for row in rows
            if row["geojson"] is not None
        ]

    async def get_state_detail(self, identifier: str) -> dict[str, Any] | None:
        """Fetch state with chronological rulers and linked events by slug or UUID."""
        parsed_uuid = _parse_uuid_or_none(identifier)
        where_clause = State.id == parsed_uuid if parsed_uuid else State.slug == identifier
        stmt = (
            select(State)
            .options(
                selectinload(State.rulers),
                selectinload(State.event_links).selectinload(EventState.event),
            )
            .where(where_clause)
        )
        state = (await self._db.execute(stmt)).scalar_one_or_none()
        if state is None:
            return None

        rulers = sorted(state.rulers, key=lambda r: (r.reign_start_year, r.reign_end_year))
        events = sorted(
            [
                {
                    "id": str(link.event.id),
                    "title": link.event.title,
                    "slug": link.event.slug,
                    "event_year": link.event.event_year,
                    "event_date_label": link.event.event_date_label,
                    "event_type": link.event.event_type,
                    "involvement_role": link.involvement_role,
                    "importance_level": link.event.importance_level,
                }
                for link in state.event_links
                if link.event is not None
            ],
            key=lambda e: e["event_year"],
        )

        return {
            "id": str(state.id),
            "name": state.name,
            "slug": state.slug,
            "short_summary": state.short_summary,
            "full_description": state.full_description,
            "capital_name": state.capital_name,
            "founding_year": state.founding_year,
            "dissolution_year": state.dissolution_year,
            "color_hex": state.color_hex,
            "region_tag": state.region_tag,
            "rulers": [
                {
                    "id": str(r.id),
                    "name": r.name,
                    "title": r.title,
                    "reign_start_year": r.reign_start_year,
                    "reign_end_year": r.reign_end_year,
                    "biography_summary": r.biography_summary,
                    "portrait_note": r.portrait_note,
                }
                for r in rulers
            ],
            "events": events,
        }

    async def get_event_detail(self, identifier: str) -> dict[str, Any] | None:
        """Fetch event detail, coordinates, participants, and direct cause-effect links."""
        parsed_uuid = _parse_uuid_or_none(identifier)
        where_clause = Event.id == parsed_uuid if parsed_uuid else Event.slug == identifier
        stmt = (
            select(
                Event,
                func.ST_X(Event.location).label("lon"),
                func.ST_Y(Event.location).label("lat"),
            )
            .where(where_clause)
        )
        row = (await self._db.execute(stmt)).first()
        if row is None:
            return None

        event, lon, lat = row[0], float(row[1]), float(row[2])

        part_stmt = (
            select(EventState.involvement_role, State)
            .join(State, EventState.state_id == State.id)
            .where(EventState.event_id == event.id)
            .order_by(State.name.asc())
        )
        participants = [
            {
                "state_id": str(state.id),
                "state_name": state.name,
                "state_slug": state.slug,
                "color_hex": state.color_hex,
                "involvement_role": role,
            }
            for role, state in (await self._db.execute(part_stmt)).all()
        ]

        cause_stmt = (
            select(CauseEffect, Event)
            .join(Event, CauseEffect.cause_event_id == Event.id)
            .where(CauseEffect.effect_event_id == event.id)
            .order_by(CauseEffect.strength.desc(), Event.event_year.asc())
        )
        causes = [
            {
                "event_id": str(cause_ev.id),
                "event_title": cause_ev.title,
                "event_slug": cause_ev.slug,
                "event_year": cause_ev.event_year,
                "relation_type": ce.relation_type,
                "explanation": ce.explanation,
                "strength": ce.strength,
            }
            for ce, cause_ev in (await self._db.execute(cause_stmt)).all()
        ]

        effect_stmt = (
            select(CauseEffect, Event)
            .join(Event, CauseEffect.effect_event_id == Event.id)
            .where(CauseEffect.cause_event_id == event.id)
            .order_by(CauseEffect.strength.desc(), Event.event_year.asc())
        )
        effects = [
            {
                "event_id": str(eff_ev.id),
                "event_title": eff_ev.title,
                "event_slug": eff_ev.slug,
                "event_year": eff_ev.event_year,
                "relation_type": ce.relation_type,
                "explanation": ce.explanation,
                "strength": ce.strength,
            }
            for ce, eff_ev in (await self._db.execute(effect_stmt)).all()
        ]

        return {
            "id": str(event.id),
            "title": event.title,
            "slug": event.slug,
            "event_year": event.event_year,
            "event_date_label": event.event_date_label,
            "event_type": event.event_type,
            "summary": event.summary,
            "detail_md": event.detail_md,
            "importance_level": event.importance_level,
            "lon": lon,
            "lat": lat,
            "participants": participants,
            "causes": causes,
            "effects": effects,
        }

    async def search_all(self, *, query: str, limit: int) -> list[dict[str, Any]]:
        """Weighted pg_trgm similarity + ILIKE search across states, rulers, events, stories."""
        escaped = _escape_like(query)
        pattern = f"%{escaped}%"
        results: list[dict[str, Any]] = []

        # 1. States (weight 1.2)
        state_sim = func.similarity(State.name, query)
        state_score = (
            state_sim * 1.2 + case((State.name.ilike(pattern, escape="\\"), 0.55), else_=0.0)
        ).label("score")
        state_stmt = (
            select(State, state_score)
            .where(
                or_(
                    State.name.ilike(pattern, escape="\\"),
                    State.short_summary.ilike(pattern, escape="\\"),
                    state_sim >= 0.15,
                )
            )
            .order_by(state_score.desc())
            .limit(limit)
        )
        for state, score in (await self._db.execute(state_stmt)).all():
            results.append(
                {
                    "entity_type": "state",
                    "id": str(state.id),
                    "title": state.name,
                    "subtitle": state.short_summary,
                    "slug": state.slug,
                    "year": state.founding_year,
                    "score": round(float(score or 0.0), 4),
                }
            )

        # 2. Rulers (weight 1.05)
        ruler_sim = func.similarity(Ruler.name, query)
        ruler_score = (
            ruler_sim * 1.05 + case((Ruler.name.ilike(pattern, escape="\\"), 0.5), else_=0.0)
        ).label("score")
        ruler_stmt = (
            select(
                Ruler,
                State.slug.label("state_slug"),
                State.name.label("state_name"),
                ruler_score,
            )
            .join(State, Ruler.state_id == State.id)
            .where(
                or_(
                    Ruler.name.ilike(pattern, escape="\\"),
                    Ruler.title.ilike(pattern, escape="\\"),
                    ruler_sim >= 0.15,
                )
            )
            .order_by(ruler_score.desc())
            .limit(limit)
        )
        for ruler, state_slug, state_name, score in (await self._db.execute(ruler_stmt)).all():
            subtitle = f"{ruler.title} — {state_name}" if ruler.title else state_name
            results.append(
                {
                    "entity_type": "ruler",
                    "id": str(ruler.id),
                    "title": ruler.name,
                    "subtitle": subtitle,
                    "slug": state_slug,
                    "year": ruler.reign_start_year,
                    "score": round(float(score or 0.0), 4),
                }
            )

        # 3. Events (weight 1.1)
        event_sim = func.similarity(Event.title, query)
        event_score = (
            event_sim * 1.1 + case((Event.title.ilike(pattern, escape="\\"), 0.5), else_=0.0)
        ).label("score")
        event_stmt = (
            select(Event, event_score)
            .where(
                or_(
                    Event.title.ilike(pattern, escape="\\"),
                    Event.summary.ilike(pattern, escape="\\"),
                    event_sim >= 0.15,
                )
            )
            .order_by(event_score.desc())
            .limit(limit)
        )
        for event, score in (await self._db.execute(event_stmt)).all():
            results.append(
                {
                    "entity_type": "event",
                    "id": str(event.id),
                    "title": event.title,
                    "subtitle": event.summary,
                    "slug": event.slug,
                    "year": event.event_year,
                    "score": round(float(score or 0.0), 4),
                }
            )

        # 4. Published StoryMaps (weight 0.95)
        story_sim = func.similarity(StoryMap.title, query)
        story_score = (
            story_sim * 0.95 + case((StoryMap.title.ilike(pattern, escape="\\"), 0.45), else_=0.0)
        ).label("score")
        story_stmt = (
            select(StoryMap, story_score)
            .where(
                StoryMap.is_published.is_(True),
                or_(
                    StoryMap.title.ilike(pattern, escape="\\"),
                    StoryMap.subtitle.ilike(pattern, escape="\\"),
                    story_sim >= 0.15,
                ),
            )
            .order_by(story_score.desc())
            .limit(limit)
        )
        for story, score in (await self._db.execute(story_stmt)).all():
            results.append(
                {
                    "entity_type": "story_map",
                    "id": str(story.id),
                    "title": story.title,
                    "subtitle": story.subtitle or story.era_label,
                    "slug": story.slug,
                    "year": None,
                    "score": round(float(score or 0.0), 4),
                }
            )

        results.sort(key=lambda item: item["score"], reverse=True)
        return results[:limit]

    async def get_timeline_markers(self) -> list[dict[str, Any]]:
        """Fetch key historical milestone events (importance >= 4) ordered chronologically."""
        stmt = (
            select(
                Event.event_year,
                Event.title,
                Event.slug,
                Event.importance_level,
            )
            .where(Event.importance_level >= 4)
            .order_by(Event.event_year.asc(), Event.importance_level.desc())
        )
        rows = (await self._db.execute(stmt)).mappings().all()
        return [
            {
                "year": row["event_year"],
                "label": row["title"],
                "event_slug": row["slug"],
                "importance_level": row["importance_level"],
            }
            for row in rows
        ]
