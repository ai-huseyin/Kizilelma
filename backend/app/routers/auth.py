"""Authentication, rotating refresh token, and user profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Body, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.deps import get_current_user, get_current_user_optional
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    MessageResponse,
    RefreshTokenPayload,
    RegisterRequest,
    UserPublic,
    UserUpdateRequest,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


def _is_mobile_client(request: Request) -> bool:
    """Detect Capacitor mobile client via X-Client-Platform header."""
    return request.headers.get("X-Client-Platform", "").strip().lower() == "mobile"


def _apply_refresh_transport(
    response: Response,
    token_payload: AuthTokenResponse,
    raw_refresh_token: str,
    *,
    is_mobile: bool,
) -> AuthTokenResponse:
    """Deliver refresh token via HttpOnly cookie on Web or JSON body on mobile."""
    if is_mobile:
        token_payload.refresh_token = raw_refresh_token
        return token_payload

    settings = get_settings()
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=raw_refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/api/v1/auth",
        max_age=settings.refresh_token_expire_days * 86400,
    )
    return token_payload


def _extract_refresh_token(
    request: Request,
    body: RefreshTokenPayload | None,
    *,
    is_mobile: bool,
) -> str | None:
    """Read refresh token from JSON body (mobile) or HttpOnly cookie (web)."""
    if is_mobile:
        return body.refresh_token if body is not None else None
    settings = get_settings()
    return request.cookies.get(settings.refresh_cookie_name)


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("3/minute")
async def register(
    request: Request,
    response: Response,
    payload: RegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new standard account and issue access + rotating refresh tokens."""
    service = AuthService(db)
    device_info = request.headers.get("User-Agent")
    token_payload, raw_refresh = await service.register(payload, device_info=device_info)
    return _apply_refresh_transport(
        response,
        token_payload,
        raw_refresh,
        is_mobile=_is_mobile_client(request),
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("5/minute")
async def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Authenticate with email and password."""
    service = AuthService(db)
    device_info = request.headers.get("User-Agent")
    token_payload, raw_refresh = await service.login(payload, device_info=device_info)
    return _apply_refresh_transport(
        response,
        token_payload,
        raw_refresh,
        is_mobile=_is_mobile_client(request),
    )


@router.post(
    "/refresh",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("10/minute")
async def refresh(
    request: Request,
    response: Response,
    body: RefreshTokenPayload | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Rotate refresh token and issue a fresh JWT access token."""
    is_mobile = _is_mobile_client(request)
    raw_refresh = _extract_refresh_token(request, body, is_mobile=is_mobile)
    service = AuthService(db)
    token_payload, new_raw_refresh = await service.refresh(
        raw_refresh,
        device_info=request.headers.get("User-Agent"),
    )
    return _apply_refresh_transport(
        response,
        token_payload,
        new_raw_refresh,
        is_mobile=is_mobile,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
async def logout(
    request: Request,
    response: Response,
    body: RefreshTokenPayload | None = Body(default=None),
    current_user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Revoke the active session refresh token and clear Web auth cookie."""
    is_mobile = _is_mobile_client(request)
    raw_refresh = _extract_refresh_token(request, body, is_mobile=is_mobile)
    service = AuthService(db)
    await service.logout(raw_refresh, current_user=current_user)

    if not is_mobile:
        settings = get_settings()
        response.delete_cookie(
            key=settings.refresh_cookie_name,
            path="/api/v1/auth",
            httponly=True,
            secure=settings.cookie_secure,
            samesite="lax",
        )

    return MessageResponse(message="Oturum başarıyla sonlandırıldı.")


@router.get(
    "/me",
    response_model=UserPublic,
    status_code=status.HTTP_200_OK,
)
async def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Return the authenticated user's profile."""
    return UserPublic.model_validate(current_user)


@router.patch(
    "/me",
    response_model=UserPublic,
    status_code=status.HTTP_200_OK,
)
async def update_me(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserPublic:
    """Update the authenticated user's profile or theme preference."""
    service = AuthService(db)
    return await service.update_profile(current_user, payload)
