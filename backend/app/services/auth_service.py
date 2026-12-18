"""Authentication, rotating refresh token, reuse detection, and profile service."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.models.user import User
from app.repositories.auth_repository import AuthRepository
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    RegisterRequest,
    UserPublic,
    UserUpdateRequest,
)


class AuthService:
    """Service layer orchestrating authentication and session rotation."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._repo = AuthRepository(db)
        self._settings = get_settings()

    async def _issue_session_tokens(
        self,
        user: User,
        *,
        device_info: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        """Create a new access token and persist a hashed rotating refresh token."""
        now = datetime.now(UTC)
        access_token = create_access_token(subject=str(user.id), role=user.role)
        raw_refresh_token = generate_refresh_token()
        token_hash = hash_refresh_token(raw_refresh_token)
        expires_at = now + timedelta(days=self._settings.refresh_token_expire_days)

        await self._repo.create_refresh_token(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
            device_info=device_info[:255] if device_info else None,
        )

        response = AuthTokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=self._settings.access_token_expire_minutes * 60,
            refresh_token=None,
            user=UserPublic.model_validate(user),
        )
        return response, raw_refresh_token

    async def register(
        self,
        payload: RegisterRequest,
        *,
        device_info: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        """Register a new standard user account with Argon2id password hashing."""
        existing = await self._repo.get_user_by_email(payload.email)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.",
            )

        password_hash = hash_password(payload.password)
        user = await self._repo.create_user(
            full_name=payload.full_name,
            email=payload.email,
            password_hash=password_hash,
            preferred_theme=payload.preferred_theme,
        )
        response, raw_refresh = await self._issue_session_tokens(user, device_info=device_info)
        await self._db.commit()
        return response, raw_refresh

    async def login(
        self,
        payload: LoginRequest,
        *,
        device_info: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        """Authenticate a user by email and password and issue rotating session tokens."""
        user = await self._repo.get_user_by_email(payload.email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="E-posta veya parola hatalı.",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Hesabınız devre dışı bırakılmıştır.",
            )

        now = datetime.now(UTC)
        await self._repo.update_user_last_login(user, now)
        session_device = payload.device_info or device_info
        response, raw_refresh = await self._issue_session_tokens(user, device_info=session_device)
        await self._db.commit()
        return response, raw_refresh

    async def refresh(
        self,
        raw_refresh_token: str | None,
        *,
        device_info: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        """Rotate a valid refresh token; revoke all user sessions on reuse detection."""
        if not raw_refresh_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Yenileme jetonu bulunamadı.",
            )

        token_hash = hash_refresh_token(raw_refresh_token)
        token_record = await self._repo.get_refresh_token_by_hash(token_hash)
        if token_record is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Geçersiz yenileme jetonu.",
            )

        now = datetime.now(UTC)

        # Reuse detection: an already-revoked token was presented again
        if token_record.revoked_at is not None:
            await self._repo.revoke_all_user_refresh_tokens(token_record.user_id, now)
            await self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=(
                    "Güvenlik ihlali: İptal edilmiş yenileme jetonu tekrar kullanıldı. "
                    "Tüm aktif oturumlar sonlandırıldı."
                ),
            )

        expires_at = token_record.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=UTC)

        if expires_at <= now:
            await self._repo.revoke_refresh_token(token_record, now)
            await self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Yenileme jetonunun süresi dolmuştur.",
            )

        user = await self._repo.get_user_by_id(token_record.user_id)
        if user is None or not user.is_active:
            await self._repo.revoke_all_user_refresh_tokens(token_record.user_id, now)
            await self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Hesap aktif değil.",
            )

        await self._repo.revoke_refresh_token(token_record, now)
        response, new_raw_refresh = await self._issue_session_tokens(
            user,
            device_info=device_info or token_record.device_info,
        )
        await self._db.commit()
        return response, new_raw_refresh

    async def logout(
        self,
        raw_refresh_token: str | None,
        *,
        current_user: User | None = None,
    ) -> None:
        """Revoke the active refresh token or all sessions for the authenticated user."""
        now = datetime.now(UTC)
        if raw_refresh_token:
            token_hash = hash_refresh_token(raw_refresh_token)
            token_record = await self._repo.get_refresh_token_by_hash(token_hash)
            if token_record is not None and token_record.revoked_at is None:
                await self._repo.revoke_refresh_token(token_record, now)
        elif current_user is not None:
            await self._repo.revoke_all_user_refresh_tokens(current_user.id, now)

        await self._db.commit()

    async def update_profile(self, user: User, payload: UserUpdateRequest) -> UserPublic:
        """Update the authenticated user's profile preferences."""
        updated = await self._repo.update_user_profile(
            user,
            full_name=payload.full_name,
            preferred_theme=payload.preferred_theme,
        )
        await self._db.commit()
        return UserPublic.model_validate(updated)
