"""Pydantic v2 schemas for the Study Notebook (Bookmarks & Notes) API."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

NotebookTargetTypeLiteral = Literal["state", "event", "year", "story"]


class NotebookCreateRequest(BaseModel):
    """Payload to create a new bookmark/note for the authenticated user."""

    target_type: NotebookTargetTypeLiteral
    target_id: uuid.UUID | None = None
    target_year: int | None = Field(default=None, ge=500, le=2100)
    title: str = Field(..., min_length=1, max_length=200)
    note_md: str | None = Field(default=None, max_length=10000)

    @field_validator("title")
    @classmethod
    def _strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Başlık boş bırakılamaz.")
        return cleaned


class NotebookUpdateRequest(BaseModel):
    """Payload to partially update a user-owned bookmark/note."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    note_md: str | None = Field(default=None, max_length=10000)
    target_year: int | None = Field(default=None, ge=500, le=2100)

    @field_validator("title")
    @classmethod
    def _strip_optional_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Başlık boş bırakılamaz.")
        return cleaned


class NotebookItemResponse(BaseModel):
    """Serialized bookmark/note item returned to its owner."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    target_type: NotebookTargetTypeLiteral
    target_id: uuid.UUID | None = None
    target_year: int | None = None
    title: str
    note_md: str | None = None
    created_at: datetime
    updated_at: datetime


class NotebookListResponse(BaseModel):
    """List response for the authenticated user's notebook items."""

    items: list[NotebookItemResponse]
    total: int
