"""Application settings loaded from environment variables."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings using Pydantic v2."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "KronoHarita"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False
    log_level: str = "INFO"

    database_url: str = Field(
        default="postgresql+asyncpg://kronoharita:change_me@db:5432/kronoharita_db"
    )
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    # JWT & Refresh Token settings
    jwt_secret_key: str = Field(
        default="dev-only-kronoharita-secret-key-at-least-32-bytes"
    )
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    refresh_cookie_name: str = "kronoharita_refresh_token"
    rate_limit_enabled: bool = True

    @property
    def cookie_secure(self) -> bool:
        """Use Secure cookies in staging/production; allow HTTP in local dev/test."""
        return self.app_env in {"staging", "production"}

    # Demo user seeding (never enabled in production with default weak passwords)
    seed_demo_users: bool = False
    seed_admin_email: str = "admin@kronoharita.local"
    seed_admin_password: str | None = None
    seed_teacher_email: str = "ogretmen@kronoharita.local"
    seed_teacher_password: str | None = None
    seed_student_email: str = "ogrenci@kronoharita.local"
    seed_student_password: str | None = None
    seed_visitor_email: str = "ziyaretci@kronoharita.local"
    seed_visitor_password: str | None = None

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        """Support comma-separated CORS_ORIGINS env strings."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
