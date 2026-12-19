"""Business logic for Cause-Effect Matrix and cycle-safe causal chain traversal."""

from __future__ import annotations

import uuid
from typing import Any, Literal, Protocol

from fastapi import HTTPException, status

from app.schemas.cause_effect import (
    CauseEffectChainNode,
    CauseEffectChainResponse,
    CauseEffectEdge,
    CauseEffectGraphResponse,
    CauseEffectNode,
)

MAX_CHAIN_DEPTH = 2


class CauseEffectRepositoryProtocol(Protocol):
    """Repository protocol for dependency injection and testing."""

    async def get_filtered_graph(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        event_type: str | None = None,
        relation_type: str | None = None,
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]: ...

    async def get_event_by_identifier(self, identifier: str) -> dict[str, Any] | None: ...

    async def get_edges_for_events(
        self,
        event_ids: set[str],
        *,
        direction: Literal["causes", "effects"],
    ) -> list[dict[str, Any]]: ...

    async def get_events_by_ids(self, event_ids: set[str]) -> dict[str, dict[str, Any]]: ...


class CauseEffectService:
    """Service layer for cause-effect graph filtering and cycle-safe BFS chains."""

    def __init__(self, repository: CauseEffectRepositoryProtocol) -> None:
        self._repo = repository

    async def get_graph(
        self,
        *,
        year_from: int | None = None,
        year_to: int | None = None,
        state_id: uuid.UUID | None = None,
        event_type: str | None = None,
        relation_type: str | None = None,
    ) -> CauseEffectGraphResponse:
        """Return filtered cause-effect event nodes and directed edges."""
        if year_from is not None and year_to is not None and year_to < year_from:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="year_to değeri year_from değerinden küçük olamaz.",
            )

        raw_nodes, raw_edges = await self._repo.get_filtered_graph(
            year_from=year_from,
            year_to=year_to,
            state_id=state_id,
            event_type=event_type,
            relation_type=relation_type,
        )
        nodes = [CauseEffectNode(**n) for n in raw_nodes]
        edges = [CauseEffectEdge(**e) for e in raw_edges]
        return CauseEffectGraphResponse(
            nodes=nodes,
            edges=edges,
            total_nodes=len(nodes),
            total_edges=len(edges),
        )

    async def get_chain(
        self,
        *,
        event_id: str,
        max_depth: int = MAX_CHAIN_DEPTH,
    ) -> CauseEffectChainResponse:
        """Traverse backward causes and forward effects up to depth<=2 with cycle protection."""
        bounded_depth = min(max(max_depth, 1), MAX_CHAIN_DEPTH)
        root_event = await self._repo.get_event_by_identifier(event_id)
        if root_event is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Belirtilen tarihsel olay bulunamadı.",
            )

        root_id = str(root_event["id"])
        edges_by_id: dict[str, dict[str, Any]] = {}
        node_meta: dict[str, tuple[int, Literal["root", "cause", "effect"]]] = {
            root_id: (0, "root")
        }

        # Backward BFS (causes) with visited set for cycle protection
        visited_backward: set[str] = {root_id}
        frontier_backward: set[str] = {root_id}
        for current_depth in range(1, bounded_depth + 1):
            if not frontier_backward:
                break
            incoming_edges = await self._repo.get_edges_for_events(
                frontier_backward, direction="causes"
            )
            next_frontier: set[str] = set()
            for edge in incoming_edges:
                edges_by_id[edge["id"]] = edge
                cause_id = str(edge["cause_event_id"])
                if cause_id in visited_backward:
                    continue
                visited_backward.add(cause_id)
                next_frontier.add(cause_id)
                if cause_id not in node_meta:
                    node_meta[cause_id] = (current_depth, "cause")
            frontier_backward = next_frontier

        # Forward BFS (effects) with visited set for cycle protection
        visited_forward: set[str] = {root_id}
        frontier_forward: set[str] = {root_id}
        for current_depth in range(1, bounded_depth + 1):
            if not frontier_forward:
                break
            outgoing_edges = await self._repo.get_edges_for_events(
                frontier_forward, direction="effects"
            )
            next_frontier = set()
            for edge in outgoing_edges:
                edges_by_id[edge["id"]] = edge
                effect_id = str(edge["effect_event_id"])
                if effect_id in visited_forward:
                    continue
                visited_forward.add(effect_id)
                next_frontier.add(effect_id)
                if effect_id not in node_meta:
                    node_meta[effect_id] = (current_depth, "effect")
            frontier_forward = next_frontier

        other_ids = set(node_meta.keys()) - {root_id}
        events_map = await self._repo.get_events_by_ids(other_ids)
        events_map[root_id] = root_event

        chain_nodes: list[CauseEffectChainNode] = []
        for nid, (depth, direction) in node_meta.items():
            ev_data = events_map.get(nid)
            if ev_data is None:
                continue
            chain_nodes.append(
                CauseEffectChainNode(
                    **ev_data,
                    depth=depth,
                    direction=direction,
                )
            )

        chain_nodes.sort(key=lambda n: (n.event_year, n.depth, n.title))
        chain_edges = [CauseEffectEdge(**e) for e in edges_by_id.values()]

        return CauseEffectChainResponse(
            root_event_id=root_id,
            max_depth=bounded_depth,
            nodes=chain_nodes,
            edges=chain_edges,
            total_nodes=len(chain_nodes),
            total_edges=len(chain_edges),
        )
