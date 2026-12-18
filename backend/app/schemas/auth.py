"""Authentication, token, and user profile schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.security import validate_password_strength


class RegisterRequest(BaseModel):
    """User registration payload. Extra fields (e.g. role) are strictly forbidden."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    preferred_theme: Literal["light", "dark"] = "light"

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        """Trim surrounding whitespace and ensure non-empty name."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Ad soyad en az 2 karakter olmalıdır.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        """Normalize e-mail address to lowercase."""
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        """Validate password complexity requirements."""
        return validate_password_strength(value)


class LoginRequest(BaseModel):
    """User login payload."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    device_info: str | None = Field(default=None, max_length=255)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        """Normalize e-mail address to lowercase."""
        return str(value).strip().lower()


class RefreshTokenPayload(BaseModel):
    """Optional JSON body for mobile clients sending refresh token."""

    model_config = ConfigDict(extra="forbid")

    refresh_token: str | None = Field(default=None, min_length=10, max_length=512)


class UserUpdateRequest(BaseModel):
    """Authenticated user self-profile update payload."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    preferred_theme: Literal["light", "dark"] | None = None

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when full_name is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Ad soyad en az 2 karakter olmalıdır.")
        return cleaned


class UserPublic(BaseModel):
    """Public user representation without sensitive credentials."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: EmailStr
    role: Literal["visitor", "registered", "teacher", "admin"]
    is_active: bool
    preferred_theme: Literal["light", "dark"]
    last_login_at: datetime | None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    """Access token response; includes refresh_token only for mobile clients."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    refresh_token: str | None = None
    user: UserPublic


class MessageResponse(BaseModel):
    """Generic status message response."""

    message: str
