"""StoryMaps, story steps, and user study notebook ORM models."""

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.user import User


class StoryMap(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Guided historical narrative with synchronized map steps."""

    __tablename__ = "story_maps"
    __table_args__ = (Index("ix_story_maps_is_published", "is_published"),)

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    subtitle: Mapped[str | None] = mapped_column(String(400), nullable=True)
    era_label: Mapped[str | None] = mapped_column(String(100), nullable=True)
    estimated_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    steps: Mapped[list[StoryStep]] = relationship(
        back_populates="story_map",
        cascade="all, delete-orphan",
        order_by="StoryStep.step_order",
    )


class StoryStep(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Individual chronological chapter within a StoryMap."""

    __tablename__ = "story_steps"
    __table_args__ = (Index("ix_story_steps_order", "story_map_id", "step_order"),)

    story_map_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("story_maps.id", ondelete="CASCADE"),
        nullable=False,
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False)
    target_year: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    narration_md: Mapped[str] = mapped_column(Text, nullable=False)
    focus_state_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("states.id", ondelete="SET NULL"),
        nullable=True,
    )
    focus_event_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("events.id", ondelete="SET NULL"),
        nullable=True,
    )
    camera_bbox_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)

    story_map: Mapped[StoryMap] = relationship(back_populates="steps")


class BookmarkNote(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """User-owned bookmark and personal study note."""

    __tablename__ = "bookmarks_notes"
    __table_args__ = (
        CheckConstraint(
            "target_type IN ('state', 'event', 'year', 'story')",
            name="target_type_valid",
        ),
        Index("ix_bookmarks_notes_user_target", "user_id", "target_type"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_type: Mapped[str] = mapped_column(String(20), nullable=False)
    target_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    target_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    note_md: Mapped[str | None] = mapped_column(Text, nullable=True)

    user: Mapped[User] = relationship(back_populates="bookmarks_notes")
