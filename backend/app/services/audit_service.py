"""Audit logging service with SHA-256 IP hashing and paginated log retrieval."""

from __future__ import annotations

import hashlib
import uuid
from typing import Any

from fastapi import Request

from app.models.user import AuditLog
from app.repositories.audit_repository import AuditRepository
from app.schemas.admin import AuditLogItem, AuditLogListResponse


def hash_ip_address(ip_address: str | None) -> str | None:
    """Return a SHA-256 hex digest of an IP address, or None if missing."""
    if not ip_address:
        return None
    normalized = ip_address.strip()
    if not normalized:
        return None
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def extract_client_ip(request: Request | None) -> str | None:
    """Extract the client IP from X-Forwarded-For or the connection socket."""
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_hop = forwarded.split(",")[0].strip()
        if first_hop:
            return first_hop
    if request.client is not None and request.client.host:
        return request.client.host
    return None


class AuditService:
    """Business logic for recording and querying audit_logs entries."""

    def __init__(self, repo: AuditRepository) -> None:
        self._repo = repo

    async def record(
        self,
        *,
        actor_user_id: uuid.UUID | None,
        action: str,
        entity_type: str,
        entity_id: uuid.UUID | None = None,
        diff_json: dict[str, Any] | None = None,
        client_ip: str | None = None,
    ) -> AuditLog:
        """Record an administrative or moderation action with hashed client IP."""
        return await self._repo.create_log(
            actor_user_id=actor_user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            diff_json=diff_json,
            ip_hash=hash_ip_address(client_ip),
        )

    async def list_logs(
        self,
        *,
        action: str | None = None,
        entity_type: str | None = None,
        actor_user_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> AuditLogListResponse:
        """Return paginated and filtered audit log entries."""
        total, rows = await self._repo.list_logs(
            action=action,
            entity_type=entity_type,
            actor_user_id=actor_user_id,
            page=page,
            page_size=page_size,
        )
        return AuditLogListResponse(
            total=total,
            page=page,
            page_size=page_size,
            items=[AuditLogItem.model_validate(row) for row in rows],
        )
