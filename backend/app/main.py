"""FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.v1.health import router as health_router
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.core.security_headers import SecurityHeadersMiddleware
from app.routers.admin import router as admin_router
from app.routers.admin_entities import router as admin_entities_router
from app.routers.auth import router as auth_router
from app.routers.cause_effects import router as cause_effects_router
from app.routers.map import router as map_router
from app.routers.notebook import router as notebook_router
from app.routers.quizzes import router as quizzes_router
from app.routers.story_maps import router as story_maps_router
from app.routers.teacher import router as teacher_router


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
    )

    application.state.limiter = limiter
    application.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    application.add_middleware(GZipMiddleware, minimum_size=500)
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Client-Platform"],
    )

    application.include_router(health_router, prefix="/api/v1")
    application.include_router(auth_router, prefix="/api/v1")
    application.include_router(map_router, prefix="/api/v1")
    application.include_router(cause_effects_router, prefix="/api/v1")
    application.include_router(story_maps_router, prefix="/api/v1")
    application.include_router(notebook_router, prefix="/api/v1")
    application.include_router(quizzes_router, prefix="/api/v1")
    application.include_router(teacher_router, prefix="/api/v1")
    application.include_router(admin_router, prefix="/api/v1")
    application.include_router(admin_entities_router, prefix="/api/v1")
    return application


app = create_app()
