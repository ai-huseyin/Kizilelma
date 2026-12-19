"""Repository for writing and querying immutable audit_logs records."""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import AuditLog


class AuditRepository:
    """Data-access layer for administrative and security audit trails."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def create_log(
        self,
        *,
        actor_user_id: uuid.UUID | None,
        action: str,
        entity_type: str,
        entity_id: uuid.UUID | None,
        diff_json: dict[str, Any] | None,
        ip_hash: str | None,
    ) -> AuditLog:
        """Persist a new audit log entry and return it."""
        entry = AuditLog(
            actor_user_id=actor_user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            diff_json=diff_json,
            ip_hash=ip_hash,
        )
        self._db.add(entry)
        await self._db.flush()
        return entry

    async def list_logs(
        self,
        *,
        action: str | None = None,
        entity_type: str | None = None,
        actor_user_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> tuple[int, list[AuditLog]]:
        """Return total count and paginated audit logs ordered newest-first."""
        filters = []
        if action:
            filters.append(AuditLog.action == action)
        if entity_type:
            filters.append(AuditLog.entity_type == entity_type)
        if actor_user_id is not None:
            filters.append(AuditLog.actor_user_id == actor_user_id)

        count_stmt = select(func.count()).select_from(AuditLog)
        if filters:
            count_stmt = count_stmt.where(*filters)
        total = int((await self._db.execute(count_stmt)).scalar_one() or 0)

        stmt = (
            select(AuditLog)
            .where(*filters)
            .order_by(AuditLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = list((await self._db.execute(stmt)).scalars().all())
        return total, rows
