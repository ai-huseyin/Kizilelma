"""Pydantic v2 schemas for the Cause-Effect Matrix and Chain Graph API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

EventTypeLiteral = Literal["battle", "treaty", "foundation", "reform", "discovery", "crisis"]
RelationTypeLiteral = Literal["direct", "structural", "trigger", "consequence"]
ChainDirectionLiteral = Literal["root", "cause", "effect"]


class CauseEffectNode(BaseModel):
    """Historical event node in the cause-effect graph."""

    id: str
    title: str
    slug: str
    event_year: int
    event_date_label: str | None = None
    event_type: str
    summary: str
    importance_level: int
    state_ids: list[str] = Field(default_factory=list)


class CauseEffectEdge(BaseModel):
    """Directed causal relationship edge between two historical events."""

    id: str
    cause_event_id: str
    effect_event_id: str
    relation_type: str
    explanation: str
    strength: int


class CauseEffectGraphResponse(BaseModel):
    """Filtered cause-effect matrix graph containing event nodes and causal edges."""

    nodes: list[CauseEffectNode]
    edges: list[CauseEffectEdge]
    total_nodes: int
    total_edges: int


class CauseEffectChainNode(CauseEffectNode):
    """Event node annotated with traversal direction and hop depth from root."""

    depth: int = Field(..., ge=0, le=2)
    direction: ChainDirectionLiteral


class CauseEffectChainResponse(BaseModel):
    """Backward (causes) and forward (effects) causal chain around a root event."""

    root_event_id: str
    max_depth: int = Field(..., ge=1, le=2)
    nodes: list[CauseEffectChainNode]
    edges: list[CauseEffectEdge]
    total_nodes: int
    total_edges: int
