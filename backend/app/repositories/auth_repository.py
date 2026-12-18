"""Database repository for user and refresh token operations."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import RefreshToken, User


class AuthRepository:
    """Async SQLAlchemy repository for authentication entities."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        """Fetch a user by primary key."""
        stmt = select(User).where(User.id == user_id)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_user_by_email(self, email: str) -> User | None:
        """Fetch a user by normalized email address."""
        stmt = select(User).where(User.email == email)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def create_user(
        self,
        *,
        full_name: str,
        email: str,
        password_hash: str,
        preferred_theme: str = "light",
    ) -> User:
        """Insert a new registered user account."""
        user = User(
            full_name=full_name,
            email=email,
            password_hash=password_hash,
            role="registered",
            is_active=True,
            preferred_theme=preferred_theme,
        )
        self._db.add(user)
        await self._db.flush()
        await self._db.refresh(user)
        return user

    async def update_user_last_login(self, user: User, login_time: datetime) -> None:
        """Update the user's last_login_at timestamp."""
        user.last_login_at = login_time
        await self._db.flush()

    async def update_user_profile(
        self,
        user: User,
        *,
        full_name: str | None = None,
        preferred_theme: str | None = None,
    ) -> User:
        """Update mutable user profile fields."""
        if full_name is not None:
            user.full_name = full_name
        if preferred_theme is not None:
            user.preferred_theme = preferred_theme
        await self._db.flush()
        await self._db.refresh(user)
        return user

    async def create_refresh_token(
        self,
        *,
        user_id: uuid.UUID,
        token_hash: str,
        expires_at: datetime,
        device_info: str | None = None,
    ) -> RefreshToken:
        """Persist a hashed refresh token record."""
        record = RefreshToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            device_info=device_info,
        )
        self._db.add(record)
        await self._db.flush()
        return record

    async def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        """Look up a refresh token record by its SHA-256 hash."""
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def revoke_refresh_token(self, token: RefreshToken, revoked_at: datetime) -> None:
        """Mark a single refresh token as revoked."""
        token.revoked_at = revoked_at
        await self._db.flush()

    async def revoke_all_user_refresh_tokens(
        self,
        user_id: uuid.UUID,
        revoked_at: datetime,
    ) -> None:
        """Revoke all active refresh tokens belonging to a user (reuse detection / logout)."""
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=revoked_at)
        )
        await self._db.execute(stmt)
        await self._db.flush()
