"""Async SQLAlchemy repository for user-owned bookmarks and study notes."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.story import BookmarkNote


class NotebookRepository:
    """Repository for CRUD operations on the bookmarks_notes table."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_by_user(
        self,
        *,
        user_id: uuid.UUID,
        target_type: str | None = None,
    ) -> list[BookmarkNote]:
        """List all notebook records belonging strictly to user_id."""
        stmt = select(BookmarkNote).where(BookmarkNote.user_id == user_id)
        if target_type is not None:
            stmt = stmt.where(BookmarkNote.target_type == target_type)
        stmt = stmt.order_by(BookmarkNote.updated_at.desc(), BookmarkNote.created_at.desc())
        return list((await self._db.execute(stmt)).scalars().all())

    async def get_by_id(self, note_id: uuid.UUID) -> BookmarkNote | None:
        """Fetch a notebook record by primary key."""
        stmt = select(BookmarkNote).where(BookmarkNote.id == note_id)
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def create(
        self,
        *,
        user_id: uuid.UUID,
        target_type: str,
        target_id: uuid.UUID | None,
        target_year: int | None,
        title: str,
        note_md: str | None,
    ) -> BookmarkNote:
        """Persist a new bookmark/note record."""
        record = BookmarkNote(
            user_id=user_id,
            target_type=target_type,
            target_id=target_id,
            target_year=target_year,
            title=title,
            note_md=note_md,
        )
        self._db.add(record)
        await self._db.commit()
        await self._db.refresh(record)
        return record

    async def update(
        self,
        record: BookmarkNote,
        *,
        title: str | None = None,
        update_title: bool = False,
        note_md: str | None = None,
        update_note_md: bool = False,
        target_year: int | None = None,
        update_target_year: bool = False,
    ) -> BookmarkNote:
        """Apply partial updates to an existing bookmark/note record."""
        if update_title and title is not None:
            record.title = title
        if update_note_md:
            record.note_md = note_md
        if update_target_year:
            record.target_year = target_year
        record.updated_at = datetime.now(UTC)
        await self._db.commit()
        await self._db.refresh(record)
        return record

    async def delete(self, record: BookmarkNote) -> None:
        """Delete a bookmark/note record."""
        await self._db.delete(record)
        await self._db.commit()
