"""Study Notebook (Bookmarks & Notes) API endpoints with RBAC and IDOR protection."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.user import User
from app.repositories.notebook_repository import NotebookRepository
from app.schemas.notebook import (
    NotebookCreateRequest,
    NotebookItemResponse,
    NotebookListResponse,
    NotebookTargetTypeLiteral,
    NotebookUpdateRequest,
)
from app.services.notebook_service import NotebookService

router = APIRouter(prefix="/notebook", tags=["notebook"])

_require_registered_plus = require_roles("registered", "teacher", "admin")


def _get_notebook_service(db: AsyncSession = Depends(get_db)) -> NotebookService:
    """Dependency factory for NotebookService."""
    return NotebookService(NotebookRepository(db))


@router.get(
    "",
    response_model=NotebookListResponse,
    summary="Kullanıcının kendi yer imi ve çalışma notlarını listele",
)
async def list_notebook_items(
    target_type: NotebookTargetTypeLiteral | None = Query(
        default=None,
        description="Hedef türü filtresi (state, event, year, story)",
    ),
    current_user: User = Depends(_require_registered_plus),
    service: NotebookService = Depends(_get_notebook_service),
) -> NotebookListResponse:
    """Return bookmarks and notes owned by the authenticated user."""
    return await service.list_items(
        current_user_id=current_user.id,
        target_type=target_type,
    )


@router.post(
    "",
    response_model=NotebookItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yeni yer imi veya çalışma notu ekle",
)
async def create_notebook_item(
    payload: NotebookCreateRequest,
    current_user: User = Depends(_require_registered_plus),
    service: NotebookService = Depends(_get_notebook_service),
) -> NotebookItemResponse:
    """Create a new bookmark/note with nh3 Markdown sanitization."""
    return await service.create_item(
        current_user_id=current_user.id,
        payload=payload,
    )


@router.patch(
    "/{note_id}",
    response_model=NotebookItemResponse,
    summary="Kullanıcıya ait çalışma notunu güncelle (IDOR korumalı)",
)
async def update_notebook_item(
    note_id: uuid.UUID,
    payload: NotebookUpdateRequest,
    current_user: User = Depends(_require_registered_plus),
    service: NotebookService = Depends(_get_notebook_service),
) -> NotebookItemResponse:
    """Partially update a bookmark/note strictly owned by the authenticated user."""
    return await service.update_item(
        note_id=note_id,
        current_user_id=current_user.id,
        payload=payload,
    )


@router.delete(
    "/{note_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Kullanıcıya ait çalışma notunu sil (IDOR korumalı)",
)
async def delete_notebook_item(
    note_id: uuid.UUID,
    current_user: User = Depends(_require_registered_plus),
    service: NotebookService = Depends(_get_notebook_service),
) -> Response:
    """Delete a bookmark/note strictly owned by the authenticated user."""
    await service.delete_item(
        note_id=note_id,
        current_user_id=current_user.id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
