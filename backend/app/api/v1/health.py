"""Health check router with DB ping readiness."""

from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    """Health check response schema."""

    status: Literal["ok", "degraded"]
    service: str
    environment: str
    database: Literal["ready", "not_configured", "unavailable"]


async def ping_database() -> Literal["ready", "not_configured", "unavailable"]:
    """Check database connectivity (extended with asyncpg/SQLAlchemy in Phase 2)."""
    return "not_configured"


@router.get("/health", response_model=HealthResponse, summary="Sistem sağlık kontrolü")
async def health_check() -> HealthResponse:
    """Return service and database readiness status."""
    from app.core.config import get_settings

    settings = get_settings()
    db_status = await ping_database()
    service_status: Literal["ok", "degraded"] = "ok" if db_status != "unavailable" else "degraded"
    return HealthResponse(
        status=service_status,
        service=settings.app_name,
        environment=settings.app_env,
        database=db_status,
    )
