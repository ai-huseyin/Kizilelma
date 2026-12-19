"""Business logic for IDOR-protected Study Notebook CRUD with nh3 XSS sanitization."""

from __future__ import annotations

import uuid
from typing import Protocol

from fastapi import HTTPException, status

from app.core.sanitize import sanitize_markdown
from app.models.story import BookmarkNote
from app.schemas.notebook import (
    NotebookCreateRequest,
    NotebookItemResponse,
    NotebookListResponse,
    NotebookTargetTypeLiteral,
    NotebookUpdateRequest,
)


class NotebookRepositoryProtocol(Protocol):
    """Repository protocol for dependency injection and testing."""

    async def list_by_user(
        self,
        *,
        user_id: uuid.UUID,
        target_type: str | None = None,
    ) -> list[BookmarkNote]: ...

    async def get_by_id(self, note_id: uuid.UUID) -> BookmarkNote | None: ...

    async def create(
        self,
        *,
        user_id: uuid.UUID,
        target_type: str,
        target_id: uuid.UUID | None,
        target_year: int | None,
        title: str,
        note_md: str | None,
    ) -> BookmarkNote: ...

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
    ) -> BookmarkNote: ...

    async def delete(self, record: BookmarkNote) -> None: ...


class NotebookService:
    """Service layer enforcing strict ownership (IDOR protection) and nh3 sanitization."""

    def __init__(self, repository: NotebookRepositoryProtocol) -> None:
        self._repo = repository

    @staticmethod
    def _ensure_owner(record: BookmarkNote | None, current_user_id: uuid.UUID) -> BookmarkNote:
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Çalışma defteri kaydı bulunamadı.",
            )
        if record.user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bu çalışma defteri kaydına erişim yetkiniz bulunmamaktadır.",
            )
        return record

    async def list_items(
        self,
        *,
        current_user_id: uuid.UUID,
        target_type: NotebookTargetTypeLiteral | None = None,
    ) -> NotebookListResponse:
        """List only the authenticated user's bookmarks and notes."""
        records = await self._repo.list_by_user(
            user_id=current_user_id,
            target_type=target_type,
        )
        items = [NotebookItemResponse.model_validate(rec) for rec in records]
        return NotebookListResponse(items=items, total=len(items))

    async def create_item(
        self,
        *,
        current_user_id: uuid.UUID,
        payload: NotebookCreateRequest,
    ) -> NotebookItemResponse:
        """Create a sanitized bookmark/note owned by current_user_id."""
        sanitized_note = sanitize_markdown(payload.note_md)
        record = await self._repo.create(
            user_id=current_user_id,
            target_type=payload.target_type,
            target_id=payload.target_id,
            target_year=payload.target_year,
            title=payload.title,
            note_md=sanitized_note,
        )
        return NotebookItemResponse.model_validate(record)

    async def update_item(
        self,
        *,
        note_id: uuid.UUID,
        current_user_id: uuid.UUID,
        payload: NotebookUpdateRequest,
    ) -> NotebookItemResponse:
        """Update a bookmark/note strictly if owned by current_user_id."""
        record = self._ensure_owner(await self._repo.get_by_id(note_id), current_user_id)
        fields = payload.model_fields_set
        sanitized_note = (
            sanitize_markdown(payload.note_md) if "note_md" in fields else None
        )
        updated = await self._repo.update(
            record,
            title=payload.title,
            update_title="title" in fields,
            note_md=sanitized_note,
            update_note_md="note_md" in fields,
            target_year=payload.target_year,
            update_target_year="target_year" in fields,
        )
        return NotebookItemResponse.model_validate(updated)

    async def delete_item(
        self,
        *,
        note_id: uuid.UUID,
        current_user_id: uuid.UUID,
    ) -> None:
        """Delete a bookmark/note strictly if owned by current_user_id."""
        record = self._ensure_owner(await self._repo.get_by_id(note_id), current_user_id)
        await self._repo.delete(record)
