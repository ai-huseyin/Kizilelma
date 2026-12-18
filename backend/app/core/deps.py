"""FastAPI authentication and 4-role RBAC dependencies."""

from __future__ import annotations

import uuid
from collections.abc import Awaitable, Callable

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.auth_repository import AuthRepository

_bearer_scheme = HTTPBearer(auto_error=False)

VALID_ROLES = frozenset({"visitor", "registered", "teacher", "admin"})


async def get_current_user_optional(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """Return the authenticated user if a valid Bearer token is present, else None (visitor)."""
    if credentials is None:
        return None

    try:
        payload = decode_access_token(credentials.credentials)
        user_id = uuid.UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz veya süresi dolmuş erişim jetonu.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    repo = AuthRepository(db)
    user = await repo.get_user_by_id(user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kullanıcı hesabı bulunamadı.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Hesabınız devre dışı bırakılmıştır.",
        )

    return user


async def get_current_user(
    current_user: User | None = Depends(get_current_user_optional),
) -> User:
    """Require an authenticated and active user."""
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bu işlem için giriş yapmanız gerekmektedir.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


def require_roles(*roles: str) -> Callable[..., Awaitable[User]]:
    """Create a FastAPI dependency enforcing that the authenticated user has an allowed role."""
    invalid = set(roles) - VALID_ROLES
    if invalid:
        raise ValueError(f"Geçersiz rol tanımı: {sorted(invalid)}")

    allowed = frozenset(roles)

    async def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bu işlem için yetkiniz bulunmamaktadır.",
            )
        return current_user

    return _role_guard
