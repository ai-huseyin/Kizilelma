"""Async SQLAlchemy repository for cause-effect graph and causal chain queries."""

from __future__ import annotations

import uuid
from typing import Any, Literal

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased, selectinload

from app.models.geography import CauseEffect, Event, EventState


def _parse_uuid_or_none(identifier: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(identifier)
    except ValueError:
        return None


def _serialize_event(event: Event) -> dict[str, Any]:
    return {
        "id": str(event.id),
        "title": event.title,
        "slug": event.slug,
        "event_year": event.event_year,
        "event_date_label": event.event_date_label,
        "event_type": event.event_type,
        "summary": event.summary,
        "importance_level": event.importance_level,
        "state_ids": sorted({str(link.state_id) for link in event.state_links}),
    }


def _serialize_edge(edge: CauseEffect) -> dict[str, Any]:
    return {
        "id": str(edge.id),
        "cause_event_id": str(edge.cause_event_id),
        "effect_event_id": str(edge.effect_event_id),
        "relation_type": edge.relation_type,
        "explanation": edge.explanation,
        "strength": edge.strength,
    }


class CauseEffectRepository:
    """Repository for querying cause-effect edges and event nodes."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_filtered_graph(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        event_type: str | None = None,
        relation_type: str | None = None,
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        """Fetch filtered cause-effect edges and all referenced event nodes."""
        cause_ev = aliased(Event)
        effect_ev = aliased(Event)

        stmt = (
            select(CauseEffect)
            .join(cause_ev, CauseEffect.cause_event_id == cause_ev.id)
            .join(effect_ev, CauseEffect.effect_event_id == effect_ev.id)
            .order_by(cause_ev.event_year.asc(), CauseEffect.strength.desc())
        )

        if relation_type is not None:
            stmt = stmt.where(CauseEffect.relation_type == relation_type)

        if year_from is not None and year_to is not None:
            stmt = stmt.where(
                or_(
                    cause_ev.event_year.between(year_from, year_to),
                    effect_ev.event_year.between(year_from, year_to),
                )
            )
        elif year_from is not None:
            stmt = stmt.where(
                or_(
                    cause_ev.event_year >= year_from,
                    effect_ev.event_year >= year_from,
                )
            )
        elif year_to is not None:
            stmt = stmt.where(
                or_(
                    cause_ev.event_year <= year_to,
                    effect_ev.event_year <= year_to,
                )
            )

        if event_type is not None:
            stmt = stmt.where(
                or_(
                    cause_ev.event_type == event_type,
                    effect_ev.event_type == event_type,
                )
            )

        if state_id is not None:
            state_events = select(EventState.event_id).where(EventState.state_id == state_id)
            stmt = stmt.where(
                or_(
                    CauseEffect.cause_event_id.in_(state_events),
                    CauseEffect.effect_event_id.in_(state_events),
                )
            )

        edges_orm = list((await self._db.execute(stmt)).scalars().all())
        if not edges_orm:
            return [], []

        referenced_ids: set[uuid.UUID] = set()
        for edge in edges_orm:
            referenced_ids.add(edge.cause_event_id)
            referenced_ids.add(edge.effect_event_id)

        events_stmt = (
            select(Event)
            .options(selectinload(Event.state_links))
            .where(Event.id.in_(referenced_ids))
            .order_by(Event.event_year.asc(), Event.title.asc())
        )
        events_orm = list((await self._db.execute(events_stmt)).scalars().all())

        nodes = [_serialize_event(ev) for ev in events_orm]
        edges = [_serialize_edge(edge) for edge in edges_orm]
        return nodes, edges

    async def get_event_by_identifier(self, identifier: str) -> dict[str, Any] | None:
        """Fetch a single event by UUID or slug."""
        parsed_uuid = _parse_uuid_or_none(identifier)
        where_clause = Event.id == parsed_uuid if parsed_uuid else Event.slug == identifier
        stmt = (
            select(Event)
            .options(selectinload(Event.state_links))
            .where(where_clause)
        )
        event = (await self._db.execute(stmt)).scalar_one_or_none()
        if event is None:
            return None
        return _serialize_event(event)

    async def get_edges_for_events(
        self,
        event_ids: set[str],
        *,
        direction: Literal["causes", "effects"],
    ) -> list[dict[str, Any]]:
        """Fetch incoming (causes) or outgoing (effects) edges for a batch of event IDs."""
        if not event_ids:
            return []
        uuid_ids = {uuid.UUID(eid) for eid in event_ids}
        if direction == "causes":
            stmt = select(CauseEffect).where(CauseEffect.effect_event_id.in_(uuid_ids))
        else:
            stmt = select(CauseEffect).where(CauseEffect.cause_event_id.in_(uuid_ids))
        stmt = stmt.order_by(CauseEffect.strength.desc())
        edges_orm = list((await self._db.execute(stmt)).scalars().all())
        return [_serialize_edge(edge) for edge in edges_orm]

    async def get_events_by_ids(self, event_ids: set[str]) -> dict[str, dict[str, Any]]:
        """Batch-fetch serialized events keyed by event ID string."""
        if not event_ids:
            return {}
        uuid_ids = {uuid.UUID(eid) for eid in event_ids}
        stmt = (
            select(Event)
            .options(selectinload(Event.state_links))
            .where(Event.id.in_(uuid_ids))
        )
        events_orm = list((await self._db.execute(stmt)).scalars().all())
        return {str(ev.id): _serialize_event(ev) for ev in events_orm}
