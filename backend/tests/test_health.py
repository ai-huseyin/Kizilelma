"""Smoke tests for health endpoint and security headers."""

from httpx import ASGITransport, AsyncClient

from app.main import app


async def test_health_endpoint_returns_ok_and_security_headers() -> None:
    """Verify /api/v1/health returns 200 OK and mandatory security headers."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "KronoHarita"
    assert payload["database"] in {"ready", "not_configured"}

    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "default-src 'self'" in response.headers["content-security-policy"]
