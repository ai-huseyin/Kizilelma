"""Historical geography, states, borders, events, cause-effect, and routes ORM models."""

import uuid

from geoalchemy2 import Geometry
from sqlalchemy import (
    CheckConstraint,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, CreatedAtMixin, TimestampMixin, UUIDPrimaryKeyMixin


class State(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Historical state or empire."""

    __tablename__ = "states"
    __table_args__ = (
        CheckConstraint(
            "dissolution_year IS NULL OR dissolution_year >= founding_year",
            name="dissolution_after_founding",
        ),
        Index(
            "ix_states_name_trgm",
            "name",
            postgresql_using="gin",
            postgresql_ops={"name": "gin_trgm_ops"},
        ),
    )

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    slug: Mapped[str] = mapped_column(String(150), unique=True, nullable=False, index=True)
    short_summary: Mapped[str] = mapped_column(String(500), nullable=False)
    full_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    capital_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    founding_year: Mapped[int] = mapped_column(Integer, nullable=False)
    dissolution_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    color_hex: Mapped[str] = mapped_column(String(7), nullable=False, default="#8B2635")
    region_tag: Mapped[str] = mapped_column(String(80), nullable=False, default="anatolia")

    rulers: Mapped[list["Ruler"]] = relationship(
        back_populates="state",
        cascade="all, delete-orphan",
    )
    borders: Mapped[list["Border"]] = relationship(
        back_populates="state",
        cascade="all, delete-orphan",
    )
    event_links: Mapped[list["EventState"]] = relationship(
        back_populates="state",
        cascade="all, delete-orphan",
    )


class Ruler(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Monarch or ruler associated with a historical state."""

    __tablename__ = "rulers"
    __table_args__ = (
        CheckConstraint("reign_end_year >= reign_start_year", name="reign_years_valid"),
        Index("ix_rulers_state_reign", "state_id", "reign_start_year", "reign_end_year"),
    )

    state_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("states.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    title: Mapped[str | None] = mapped_column(String(120), nullable=True)
    reign_start_year: Mapped[int] = mapped_column(Integer, nullable=False)
    reign_end_year: Mapped[int] = mapped_column(Integer, nullable=False)
    biography_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    portrait_note: Mapped[str | None] = mapped_column(String(300), nullable=True)

    state: Mapped["State"] = relationship(back_populates="rulers")


class Border(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Time-sliced MultiPolygon border geometry in SRID 4326."""

    __tablename__ = "borders"
    __table_args__ = (
        CheckConstraint("valid_to_year >= valid_from_year", name="border_valid_years"),
        Index("ix_borders_geom_gist", "geom", postgresql_using="gist"),
        Index("ix_borders_valid_years", "valid_from_year", "valid_to_year"),
        Index("ix_borders_state_id", "state_id"),
    )

    state_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("states.id", ondelete="CASCADE"),
        nullable=False,
    )
    valid_from_year: Mapped[int] = mapped_column(Integer, nullable=False)
    valid_to_year: Mapped[int] = mapped_column(Integer, nullable=False)
    geom: Mapped[object] = mapped_column(
        Geometry(geometry_type="MULTIPOLYGON", srid=4326, spatial_index=False),
        nullable=False,
    )
    area_km2: Mapped[float | None] = mapped_column(Float, nullable=True)
    source_note: Mapped[str | None] = mapped_column(String(300), nullable=True)

    state: Mapped["State"] = relationship(back_populates="borders")


class Event(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Historical event with Point geometry in SRID 4326."""

    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint(
            "event_type IN ('battle', 'treaty', 'foundation', 'reform', 'discovery', 'crisis')",
            name="event_type_valid",
        ),
        CheckConstraint(
            "importance_level BETWEEN 1 AND 5",
            name="importance_level_range",
        ),
        Index("ix_events_location_gist", "location", postgresql_using="gist"),
        Index("ix_events_event_year", "event_year"),
        Index("ix_events_event_type", "event_type"),
        Index(
            "ix_events_title_trgm",
            "title",
            postgresql_using="gin",
            postgresql_ops={"title": "gin_trgm_ops"},
        ),
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    event_year: Mapped[int] = mapped_column(Integer, nullable=False)
    event_date_label: Mapped[str | None] = mapped_column(String(80), nullable=True)
    event_type: Mapped[str] = mapped_column(String(30), nullable=False)
    summary: Mapped[str] = mapped_column(String(600), nullable=False)
    detail_md: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[object] = mapped_column(
        Geometry(geometry_type="POINT", srid=4326, spatial_index=False),
        nullable=False,
    )
    importance_level: Mapped[int] = mapped_column(Integer, nullable=False, default=3)

    state_links: Mapped[list["EventState"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan",
    )


class EventState(CreatedAtMixin, Base):
    """Many-to-many association between events and involved states."""

    __tablename__ = "event_states"
    __table_args__ = (
        CheckConstraint(
            "involvement_role IN ('belligerent', 'victor', 'signatory', 'affected')",
            name="involvement_role_valid",
        ),
        Index("ix_event_states_state_id", "state_id"),
    )

    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        primary_key=True,
    )
    state_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("states.id", ondelete="CASCADE"),
        primary_key=True,
    )
    involvement_role: Mapped[str] = mapped_column(String(30), nullable=False)

    event: Mapped["Event"] = relationship(back_populates="state_links")
    state: Mapped["State"] = relationship(back_populates="event_links")


class CauseEffect(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Directed cause-and-effect relationship between two distinct events."""

    __tablename__ = "cause_effects"
    __table_args__ = (
        CheckConstraint("cause_event_id <> effect_event_id", name="distinct_events"),
        CheckConstraint(
            "relation_type IN ('direct', 'structural', 'trigger', 'consequence')",
            name="relation_type_valid",
        ),
        CheckConstraint("strength BETWEEN 1 AND 5", name="strength_range"),
        UniqueConstraint("cause_event_id", "effect_event_id", name="uq_cause_effects_pair"),
        Index("ix_cause_effects_cause_event_id", "cause_event_id"),
        Index("ix_cause_effects_effect_event_id", "effect_event_id"),
    )

    cause_event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
    )
    effect_event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
    )
    relation_type: Mapped[str] = mapped_column(String(30), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    strength: Mapped[int] = mapped_column(Integer, nullable=False, default=3)


class Route(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Historical trade, campaign, migration, or maritime route (LineString 4326)."""

    __tablename__ = "routes"
    __table_args__ = (
        CheckConstraint(
            "route_type IN ('trade', 'campaign', 'migration', 'maritime')",
            name="route_type_valid",
        ),
        CheckConstraint("valid_to_year >= valid_from_year", name="route_valid_years"),
        Index("ix_routes_geom_gist", "geom", postgresql_using="gist"),
        Index("ix_routes_valid_years", "valid_from_year", "valid_to_year"),
    )

    name: Mapped[str] = mapped_column(String(180), nullable=False)
    route_type: Mapped[str] = mapped_column(String(30), nullable=False)
    valid_from_year: Mapped[int] = mapped_column(Integer, nullable=False)
    valid_to_year: Mapped[int] = mapped_column(Integer, nullable=False)
    state_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("states.id", ondelete="SET NULL"),
        nullable=True,
    )
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    geom: Mapped[object] = mapped_column(
        Geometry(geometry_type="LINESTRING", srid=4326, spatial_index=False),
        nullable=False,
    )
    color_hex: Mapped[str] = mapped_column(String(7), nullable=False, default="#9A6B2F")
