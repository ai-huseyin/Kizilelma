"""Authentication, rotating refresh token, reuse detection, rate limit, and 4-role RBAC tests."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import APIRouter, Depends
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.deps import get_current_user_optional, require_roles
from app.core.rate_limit import limiter
from app.core.security import create_access_token, hash_password, hash_refresh_token
from app.db.session import get_db
from app.main import create_app
from app.models.user import RefreshToken, User


class InMemoryAuthStore:
    """In-memory store backing FakeAuthRepository for isolated unit/integration tests."""

    def __init__(self) -> None:
        self.users_by_id: dict[uuid.UUID, User] = {}
        self.users_by_email: dict[str, User] = {}
        self.tokens_by_hash: dict[str, RefreshToken] = {}

    def add_seed_user(
        self,
        *,
        email: str,
        password: str,
        role: str,
        full_name: str = "Test Kullanıcısı",
        is_active: bool = True,
    ) -> User:
        now = datetime.now(UTC)
        user = User(
            id=uuid.uuid4(),
            full_name=full_name,
            email=email.lower(),
            password_hash=hash_password(password),
            role=role,
            is_active=is_active,
            preferred_theme="light",
            created_at=now,
            updated_at=now,
        )
        self.users_by_id[user.id] = user
        self.users_by_email[user.email] = user
        return user


class FakeAsyncSession:
    """Minimal async session stub for AuthService commit/flush."""

    async def commit(self) -> None:
        return None

    async def flush(self) -> None:
        return None


class FakeAuthRepository:
    """In-memory drop-in replacement for AuthRepository."""

    def __init__(self, store: InMemoryAuthStore) -> None:
        self._store = store

    async def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self._store.users_by_id.get(user_id)

    async def get_user_by_email(self, email: str) -> User | None:
        return self._store.users_by_email.get(email)

    async def create_user(
        self,
        *,
        full_name: str,
        email: str,
        password_hash: str,
        preferred_theme: str = "light",
    ) -> User:
        now = datetime.now(UTC)
        user = User(
            id=uuid.uuid4(),
            full_name=full_name,
            email=email,
            password_hash=password_hash,
            role="registered",
            is_active=True,
            preferred_theme=preferred_theme,
            created_at=now,
            updated_at=now,
        )
        self._store.users_by_id[user.id] = user
        self._store.users_by_email[user.email] = user
        return user

    async def update_user_last_login(self, user: User, login_time: datetime) -> None:
        user.last_login_at = login_time

    async def update_user_profile(
        self,
        user: User,
        *,
        full_name: str | None = None,
        preferred_theme: str | None = None,
    ) -> User:
        if full_name is not None:
            user.full_name = full_name
        if preferred_theme is not None:
            user.preferred_theme = preferred_theme
        return user

    async def create_refresh_token(
        self,
        *,
        user_id: uuid.UUID,
        token_hash: str,
        expires_at: datetime,
        device_info: str | None = None,
    ) -> RefreshToken:
        record = RefreshToken(
            id=uuid.uuid4(),
            user_id=user_id,
            token_hash=token_hash,
            device_info=device_info,
            expires_at=expires_at,
            revoked_at=None,
            created_at=datetime.now(UTC),
        )
        self._store.tokens_by_hash[token_hash] = record
        return record

    async def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        return self._store.tokens_by_hash.get(token_hash)

    async def revoke_refresh_token(self, token: RefreshToken, revoked_at: datetime) -> None:
        token.revoked_at = revoked_at

    async def revoke_all_user_refresh_tokens(
        self,
        user_id: uuid.UUID,
        revoked_at: datetime,
    ) -> None:
        for record in self._store.tokens_by_hash.values():
            if record.user_id == user_id and record.revoked_at is None:
                record.revoked_at = revoked_at


@pytest.fixture
def auth_test_env(monkeypatch: pytest.MonkeyPatch):
    """Configure isolated FastAPI app with in-memory auth store and reset rate limiter."""
    store = InMemoryAuthStore()

    def _repo_factory(_db: object) -> FakeAuthRepository:
        return FakeAuthRepository(store)

    monkeypatch.setattr("app.services.auth_service.AuthRepository", _repo_factory)
    monkeypatch.setattr("app.core.deps.AuthRepository", _repo_factory)

    # Reset slowapi storage between tests and disable by default unless explicitly tested
    limiter.reset()
    limiter.enabled = False

    app = create_app()

    # Attach temporary RBAC probe routes for 4-role matrix verification
    rbac_probe = APIRouter(prefix="/api/v1/_rbac-test")

    @rbac_probe.get("/visitor-ok")
    async def visitor_ok(user: User | None = Depends(get_current_user_optional)) -> dict[str, str]:
        return {"role": user.role if user else "visitor"}

    @rbac_probe.get("/teacher-only")
    async def teacher_only(
        user: User = Depends(require_roles("teacher", "admin")),
    ) -> dict[str, str]:
        return {"role": user.role}

    @rbac_probe.get("/admin-only")
    async def admin_only(user: User = Depends(require_roles("admin"))) -> dict[str, str]:
        return {"role": user.role}

    app.include_router(rbac_probe)

    async def _override_get_db():
        yield FakeAsyncSession()

    app.dependency_overrides[get_db] = _override_get_db
    return app, store


async def test_register_rejects_weak_password_and_role_escalation(auth_test_env) -> None:
    """Weak passwords and extra role fields must be rejected with 422."""
    app, _ = auth_test_env
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        # Weak password (no uppercase / no digit)
        resp_weak = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Ahmet Yılmaz",
                "email": "ahmet@example.com",
                "password": "weakpassword",
            },
        )
        assert resp_weak.status_code == 422

        # Role escalation attempt
        resp_role = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Ahmet Yılmaz",
                "email": "ahmet@example.com",
                "password": "StrongPassword1",
                "role": "admin",
            },
        )
        assert resp_role.status_code == 422


async def test_register_login_web_cookie_and_argon2id_hash(auth_test_env) -> None:
    """Web register/login stores Argon2id + SHA-256 refresh hash and sets HttpOnly cookie."""
    app, store = auth_test_env
    settings = get_settings()
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Elif Demir",
                "email": "Elif@Example.com",
                "password": "StrongPassword1",
                "preferred_theme": "dark",
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["access_token"]
        assert data["refresh_token"] is None
        assert data["user"]["role"] == "registered"
        assert data["user"]["email"] == "elif@example.com"
        assert data["user"]["preferred_theme"] == "dark"

        # Cookie set on Web
        cookie_val = resp.cookies.get(settings.refresh_cookie_name)
        assert cookie_val is not None

        # Verify Argon2id password hash and SHA-256 refresh token hash in store
        stored_user = store.users_by_email["elif@example.com"]
        assert stored_user.password_hash.startswith("$argon2id$")
        assert hash_refresh_token(cookie_val) in store.tokens_by_hash
        assert cookie_val not in store.tokens_by_hash

        # Duplicate registration returns 409
        dup_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Elif Demir",
                "email": "elif@example.com",
                "password": "StrongPassword1",
            },
        )
        assert dup_resp.status_code == 409

        # Wrong password returns 401
        bad_login = await client.post(
            "/api/v1/auth/login",
            json={"email": "elif@example.com", "password": "WrongPassword1"},
        )
        assert bad_login.status_code == 401


async def test_refresh_rotation_and_reuse_detection(auth_test_env) -> None:
    """Reusing a rotated refresh token must fail with 401 and revoke all user sessions."""
    app, store = auth_test_env
    settings = get_settings()
    store.add_seed_user(email="student@example.com", password="Password123", role="registered")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        login_resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "student@example.com", "password": "Password123"},
        )
        assert login_resp.status_code == 200
        old_cookie = login_resp.cookies.get(settings.refresh_cookie_name)
        assert old_cookie is not None

        # First refresh succeeds and rotates token
        refresh_resp = await client.post("/api/v1/auth/refresh")
        assert refresh_resp.status_code == 200
        new_cookie = refresh_resp.cookies.get(settings.refresh_cookie_name)
        assert new_cookie is not None
        assert new_cookie != old_cookie

        # Reuse attack: attacker replays old_cookie
        client.cookies.set(settings.refresh_cookie_name, old_cookie)
        reuse_resp = await client.post("/api/v1/auth/refresh")
        assert reuse_resp.status_code == 401

        # Even the legitimate new_cookie must now be revoked
        client.cookies.set(settings.refresh_cookie_name, new_cookie)
        victim_resp = await client.post("/api/v1/auth/refresh")
        assert victim_resp.status_code == 401


async def test_mobile_refresh_adapter_and_logout(auth_test_env) -> None:
    """Mobile clients receive/send refresh_token in JSON and logout revokes it."""
    app, store = auth_test_env
    store.add_seed_user(email="mobile@example.com", password="Password123", role="registered")

    transport = ASGITransport(app=app)
    mobile_headers = {"X-Client-Platform": "mobile"}

    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        login_resp = await client.post(
            "/api/v1/auth/login",
            headers=mobile_headers,
            json={"email": "mobile@example.com", "password": "Password123"},
        )
        assert login_resp.status_code == 200
        raw_refresh = login_resp.json()["refresh_token"]
        assert raw_refresh is not None
        assert len(login_resp.cookies) == 0

        # Mobile refresh via JSON body
        refresh_resp = await client.post(
            "/api/v1/auth/refresh",
            headers=mobile_headers,
            json={"refresh_token": raw_refresh},
        )
        assert refresh_resp.status_code == 200
        rotated_refresh = refresh_resp.json()["refresh_token"]
        assert rotated_refresh is not None
        assert rotated_refresh != raw_refresh

        # Mobile logout revokes token
        logout_resp = await client.post(
            "/api/v1/auth/logout",
            headers=mobile_headers,
            json={"refresh_token": rotated_refresh},
        )
        assert logout_resp.status_code == 200

        after_logout = await client.post(
            "/api/v1/auth/refresh",
            headers=mobile_headers,
            json={"refresh_token": rotated_refresh},
        )
        assert after_logout.status_code == 401


async def test_expired_refresh_token_and_inactive_user(auth_test_env) -> None:
    """Expired refresh token returns 401 and inactive user login returns 403."""
    app, store = auth_test_env
    inactive_user = store.add_seed_user(
        email="inactive@example.com",
        password="Password123",
        role="registered",
        is_active=False,
    )
    active_user = store.add_seed_user(
        email="active@example.com",
        password="Password123",
        role="registered",
    )

    raw_expired = "expired-token-sample-1234567890"
    store.tokens_by_hash[hash_refresh_token(raw_expired)] = RefreshToken(
        id=uuid.uuid4(),
        user_id=active_user.id,
        token_hash=hash_refresh_token(raw_expired),
        expires_at=datetime.now(UTC) - timedelta(minutes=5),
        created_at=datetime.now(UTC),
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp_inactive = await client.post(
            "/api/v1/auth/login",
            json={"email": inactive_user.email, "password": "Password123"},
        )
        assert resp_inactive.status_code == 403

        resp_expired = await client.post(
            "/api/v1/auth/refresh",
            headers={"X-Client-Platform": "mobile"},
            json={"refresh_token": raw_expired},
        )
        assert resp_expired.status_code == 401


async def test_me_endpoints_and_4_role_rbac_matrix(auth_test_env) -> None:
    """Verify /auth/me, profile PATCH, and 401/403 matrix across all 4 roles."""
    app, store = auth_test_env
    visitor = store.add_seed_user(email="v@example.com", password="Password123", role="visitor")
    registered = store.add_seed_user(
        email="r@example.com", password="Password123", role="registered"
    )
    teacher = store.add_seed_user(email="t@example.com", password="Password123", role="teacher")
    admin = store.add_seed_user(email="a@example.com", password="Password123", role="admin")

    tokens = {
        "visitor": create_access_token(str(visitor.id), visitor.role),
        "registered": create_access_token(str(registered.id), registered.role),
        "teacher": create_access_token(str(teacher.id), teacher.role),
        "admin": create_access_token(str(admin.id), admin.role),
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        # Unauthenticated checks
        assert (await client.get("/api/v1/auth/me")).status_code == 401
        assert (await client.get("/api/v1/_rbac-test/visitor-ok")).json() == {"role": "visitor"}
        assert (await client.get("/api/v1/_rbac-test/teacher-only")).status_code == 401
        assert (await client.get("/api/v1/_rbac-test/admin-only")).status_code == 401

        # Invalid bearer token -> 401 even on optional endpoint
        bad_auth = {"Authorization": "Bearer invalid.jwt.token"}
        bad_resp = await client.get("/api/v1/_rbac-test/visitor-ok", headers=bad_auth)
        assert bad_resp.status_code == 401

        # Role matrix
        for role_name, expected_teacher, expected_admin in [
            ("visitor", 403, 403),
            ("registered", 403, 403),
            ("teacher", 200, 403),
            ("admin", 200, 200),
        ]:
            headers = {"Authorization": f"Bearer {tokens[role_name]}"}
            assert (
                await client.get("/api/v1/_rbac-test/teacher-only", headers=headers)
            ).status_code == expected_teacher
            assert (
                await client.get("/api/v1/_rbac-test/admin-only", headers=headers)
            ).status_code == expected_admin

        # Profile GET & PATCH
        reg_headers = {"Authorization": f"Bearer {tokens['registered']}"}
        me_resp = await client.get("/api/v1/auth/me", headers=reg_headers)
        assert me_resp.status_code == 200
        assert me_resp.json()["email"] == "r@example.com"

        patch_resp = await client.patch(
            "/api/v1/auth/me",
            headers=reg_headers,
            json={"full_name": "Yeni İsim", "preferred_theme": "dark"},
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["full_name"] == "Yeni İsim"
        assert patch_resp.json()["preferred_theme"] == "dark"


async def test_rate_limiting_on_login_and_register(auth_test_env) -> None:
    """SlowAPI must enforce 5/min on /login and 3/min on /register."""
    app, _ = auth_test_env
    limiter.reset()
    limiter.enabled = True

    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            # 5 login attempts allowed, 6th returns 429
            for _ in range(5):
                r = await client.post(
                    "/api/v1/auth/login",
                    json={"email": "nobody@example.com", "password": "Password123"},
                )
                assert r.status_code == 401
            r_limited = await client.post(
                "/api/v1/auth/login",
                json={"email": "nobody@example.com", "password": "Password123"},
            )
            assert r_limited.status_code == 429

            # 3 register attempts allowed, 4th returns 429
            for i in range(3):
                r = await client.post(
                    "/api/v1/auth/register",
                    json={
                        "full_name": f"Kullanıcı {i}",
                        "email": f"user{i}@example.com",
                        "password": "StrongPassword1",
                    },
                )
                assert r.status_code == 201
            r_reg_limited = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Kullanıcı 4",
                    "email": "user4@example.com",
                    "password": "StrongPassword1",
                },
            )
            assert r_reg_limited.status_code == 429
    finally:
        limiter.enabled = False
        limiter.reset()
