"""Tests for authentication, JWT, CSRF, rotation, RBAC defaults, and rate limiting."""

from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie

import jwt
import pytest

from app import create_app
from app.auth.security import hash_refresh_token
from app.config import Config, DEFAULT_JWT_SECRET_KEY, DEFAULT_SECRET_KEY, TestingConfig
from app.extensions import db as _db
from app.models.refresh_token import RefreshToken
from app.models.user import User


def _parse_set_cookie_headers(response) -> dict[str, dict]:
    """Parse all Set-Cookie headers into a dict keyed by cookie name."""
    cookies: dict[str, dict] = {}
    for header in response.headers.getlist("Set-Cookie"):
        parsed = SimpleCookie()
        parsed.load(header)
        for name, morsel in parsed.items():
            cookies[name] = {
                "value": morsel.value,
                "path": morsel["path"],
                "httponly": bool(morsel["httponly"]),
                "samesite": morsel["samesite"],
                "max_age": morsel["max-age"],
            }
    return cookies


# ---------------------------------------------------------------------------
# Configuration / Secret Validation
# ---------------------------------------------------------------------------


def test_production_refuses_default_secret_key():
    """App must refuse to start in production with a default SECRET_KEY."""

    class BadProdConfig(Config):
        IS_PRODUCTION = True
        SECRET_KEY = DEFAULT_SECRET_KEY
        JWT_SECRET_KEY = "a-real-production-jwt-secret-value-123456"
        SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"

    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        create_app(BadProdConfig)


def test_production_refuses_default_jwt_secret_key():
    """App must refuse to start in production with a default JWT_SECRET_KEY."""

    class BadProdJwtConfig(Config):
        IS_PRODUCTION = True
        SECRET_KEY = "a-real-production-flask-secret-value-123456"
        JWT_SECRET_KEY = DEFAULT_JWT_SECRET_KEY
        SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"

    with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
        create_app(BadProdJwtConfig)


def test_production_starts_with_valid_custom_secrets():
    """App starts normally in production when non-default secrets are supplied."""

    class GoodProdConfig(Config):
        IS_PRODUCTION = True
        SECRET_KEY = "a-strong-unique-flask-secret-key-xyz"
        JWT_SECRET_KEY = "a-strong-unique-jwt-secret-key-abc"
        SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"

    app = create_app(GoodProdConfig)
    assert app.config["IS_PRODUCTION"] is True


# ---------------------------------------------------------------------------
# Registration & Validation
# ---------------------------------------------------------------------------


def test_register_normalizes_email_and_sets_defaults(client):
    """Registration lowercases email, hashes password, and defaults role/is_active."""
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Dev",
            "email": "  Alice.DEV@Example.COM ",
            "password": "strongpassword123",
        },
        headers={"X-Client-Platform": "native"},
    )
    assert resp.status_code == 201
    data = resp.get_json()
    assert data["user"]["email"] == "alice.dev@example.com"
    assert data["user"]["role"] == "developer"
    assert data["user"]["is_active"] is True
    assert "password_hash" not in data["user"]
    assert data["auth_mode"] == "bearer"
    assert data["access_token"]
    assert data["refresh_token"]

    # Refresh token stored in DB must be hashed, never plaintext.
    stored = RefreshToken.query.first()
    assert stored is not None
    assert stored.token_hash != data["refresh_token"]
    assert stored.token_hash == hash_refresh_token(data["refresh_token"])


def test_register_rejects_short_password(client):
    """Passwords shorter than 8 characters must be rejected."""
    resp = client.post(
        "/api/auth/register",
        json={"full_name": "Short Pass", "email": "short@example.com", "password": "abc1234"},
    )
    assert resp.status_code == 400
    assert "8" in resp.get_json()["error"]


def test_register_rejects_duplicate_email_case_insensitive(client):
    """Email uniqueness must be enforced case-insensitively."""
    client.post(
        "/api/auth/register",
        json={"full_name": "First", "email": "dup@example.com", "password": "password123"},
    )
    resp = client.post(
        "/api/auth/register",
        json={"full_name": "Second", "email": "DUP@Example.com", "password": "password123"},
    )
    assert resp.status_code == 409


# ---------------------------------------------------------------------------
# Generic Login Errors
# ---------------------------------------------------------------------------


def test_login_uses_generic_error_for_unknown_email_and_wrong_password(client, db):
    """Failed logins never reveal whether email or password was wrong (or inactive)."""
    client.post(
        "/api/auth/register",
        json={"full_name": "Bob", "email": "bob@example.com", "password": "password123"},
    )

    unknown = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "password123"},
    )
    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "wrongpassword"},
    )

    user = User.query.filter_by(email="bob@example.com").first()
    user.is_active = False
    db.session.commit()
    inactive = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "password123"},
    )

    assert unknown.status_code == 401
    assert wrong_pw.status_code == 401
    assert inactive.status_code == 401
    assert unknown.get_json()["error"] == wrong_pw.get_json()["error"] == inactive.get_json()["error"]


# ---------------------------------------------------------------------------
# Native Bearer Flow (Tokens + Rotation + Reuse Detection + Logout)
# ---------------------------------------------------------------------------


def test_native_auth_flow_rotation_reuse_detection_and_logout(client):
    """Full native Bearer flow including refresh rotation and reuse revocation."""
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Nat User", "email": "nat@example.com", "password": "password123"},
        headers={"X-Client-Platform": "native"},
    )
    tokens_1 = reg.get_json()
    access_1 = tokens_1["access_token"]
    refresh_1 = tokens_1["refresh_token"]

    # /me succeeds with Bearer access token.
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {access_1}"})
    assert me_resp.status_code == 200
    assert me_resp.get_json()["user"]["email"] == "nat@example.com"

    # Refresh rotates token pair.
    ref_resp = client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_1},
        headers={"X-Client-Platform": "native"},
    )
    assert ref_resp.status_code == 200
    tokens_2 = ref_resp.get_json()
    refresh_2 = tokens_2["refresh_token"]
    assert refresh_2 != refresh_1

    # Old refresh token is marked revoked and linked to replacement.
    old_record = RefreshToken.query.filter_by(token_hash=hash_refresh_token(refresh_1)).first()
    new_record = RefreshToken.query.filter_by(token_hash=hash_refresh_token(refresh_2)).first()
    assert old_record.revoked is True
    assert old_record.replaced_by_id == new_record.id

    # Reusing the revoked old token revokes the entire family (including refresh_2).
    reuse_resp = client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_1},
        headers={"X-Client-Platform": "native"},
    )
    assert reuse_resp.status_code == 401
    assert "reuse" in reuse_resp.get_json()["error"].lower()

    after_reuse = client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_2},
        headers={"X-Client-Platform": "native"},
    )
    assert after_reuse.status_code == 401

    # Fresh login + logout revokes the new refresh token in DB.
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "nat@example.com", "password": "password123"},
        headers={"X-Client-Platform": "native"},
    )
    tokens_3 = login_resp.get_json()
    logout_resp = client.post(
        "/api/auth/logout",
        json={"refresh_token": tokens_3["refresh_token"]},
        headers={"X-Client-Platform": "native"},
    )
    assert logout_resp.status_code == 200

    refresh_after_logout = client.post(
        "/api/auth/refresh",
        json={"refresh_token": tokens_3["refresh_token"]},
        headers={"X-Client-Platform": "native"},
    )
    assert refresh_after_logout.status_code == 401


def test_expired_refresh_token_is_rejected(client, db):
    """An expired refresh token returns 401 and gets marked revoked."""
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Exp User", "email": "exp@example.com", "password": "password123"},
        headers={"X-Client-Platform": "native"},
    )
    raw_refresh = reg.get_json()["refresh_token"]
    record = RefreshToken.query.filter_by(token_hash=hash_refresh_token(raw_refresh)).first()
    record.expires_at = datetime.now(timezone.utc) - timedelta(seconds=10)
    db.session.commit()

    resp = client.post(
        "/api/auth/refresh",
        json={"refresh_token": raw_refresh},
        headers={"X-Client-Platform": "native"},
    )
    assert resp.status_code == 401
    assert db.session.get(RefreshToken, record.id).revoked is True


def test_access_token_lifetime_matches_config(app, client):
    """Access JWT exp - iat matches configured JWT_ACCESS_TOKEN_EXPIRES."""
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Ttl User", "email": "ttl@example.com", "password": "password123"},
        headers={"X-Client-Platform": "native"},
    )
    token = reg.get_json()["access_token"]
    payload = jwt.decode(token, app.config["JWT_SECRET_KEY"], algorithms=["HS256"])
    expected_seconds = int(app.config["JWT_ACCESS_TOKEN_EXPIRES"].total_seconds())
    assert payload["exp"] - payload["iat"] == expected_seconds


# ---------------------------------------------------------------------------
# Web Cookie + CSRF Flow
# ---------------------------------------------------------------------------


def test_web_cookie_flow_scopes_refresh_path_enforces_csrf_and_clears_on_logout(client):
    """Web mode sets HttpOnly cookies, scopes refresh path, enforces CSRF, and clears cookies."""
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Web User", "email": "web@example.com", "password": "password123"},
        headers={"X-Client-Platform": "web"},
    )
    assert reg.status_code == 201
    body = reg.get_json()
    assert body["auth_mode"] == "cookie"
    assert "access_token" not in body
    assert "refresh_token" not in body

    cookies = _parse_set_cookie_headers(reg)
    assert cookies["access_token"]["httponly"] is True
    assert cookies["access_token"]["path"] == "/api"
    assert cookies["refresh_token"]["httponly"] is True
    # Strictly scoped to /api/auth/refresh only.
    assert cookies["refresh_token"]["path"] == "/api/auth/refresh"
    assert cookies["csrf_token"]["httponly"] is False
    assert cookies["csrf_token"]["value"]

    csrf_1 = cookies["csrf_token"]["value"]

    # /me succeeds using the HttpOnly access cookie automatically held by test client.
    me_resp = client.get("/api/auth/me", headers={"X-Client-Platform": "web"})
    assert me_resp.status_code == 200
    assert me_resp.get_json()["user"]["email"] == "web@example.com"

    # Refresh without CSRF header must fail with 403.
    no_csrf = client.post("/api/auth/refresh", headers={"X-Client-Platform": "web"})
    assert no_csrf.status_code == 403

    # Refresh with wrong CSRF header must fail with 403.
    bad_csrf = client.post(
        "/api/auth/refresh",
        headers={"X-Client-Platform": "web", "X-CSRF-Token": "wrong-csrf"},
    )
    assert bad_csrf.status_code == 403

    # Refresh with matching CSRF header succeeds and rotates CSRF cookie.
    ok_refresh = client.post(
        "/api/auth/refresh",
        headers={"X-Client-Platform": "web", "X-CSRF-Token": csrf_1},
    )
    assert ok_refresh.status_code == 200
    refreshed_cookies = _parse_set_cookie_headers(ok_refresh)
    csrf_2 = refreshed_cookies["csrf_token"]["value"]
    assert csrf_2 != csrf_1

    # Logout without CSRF header must fail with 403.
    bad_logout = client.post("/api/auth/logout", headers={"X-Client-Platform": "web"})
    assert bad_logout.status_code == 403

    # Logout with valid CSRF header revokes DB refresh token family and clears cookies.
    logout_resp = client.post(
        "/api/auth/logout",
        headers={"X-Client-Platform": "web", "X-CSRF-Token": csrf_2},
    )
    assert logout_resp.status_code == 200
    cleared = _parse_set_cookie_headers(logout_resp)
    assert cleared["access_token"]["max_age"] == "0"
    assert cleared["refresh_token"]["max_age"] == "0"
    assert cleared["refresh_token"]["path"] == "/api/auth/refresh"
    assert cleared["csrf_token"]["max_age"] == "0"

    # Every refresh token for this user is now revoked in DB.
    active_tokens = RefreshToken.query.filter_by(revoked=False).count()
    assert active_tokens == 0


# ---------------------------------------------------------------------------
# Rate Limiting (5 attempts / minute / IP)
# ---------------------------------------------------------------------------


def test_rate_limit_on_login_and_register():
    """Login and register enforce 5 attempts per minute per IP (returns 429 on 6th)."""

    class RateLimitedTestConfig(TestingConfig):
        RATELIMIT_ENABLED = True
        RATELIMIT_STORAGE_URI = "memory://"

    rl_app = create_app(RateLimitedTestConfig)
    with rl_app.app_context():
        _db.create_all()
        rl_client = rl_app.test_client()

        for _ in range(5):
            resp = rl_client.post(
                "/api/auth/login",
                json={"email": "rl@example.com", "password": "wrongpassword"},
            )
            assert resp.status_code == 401
        blocked_login = rl_client.post(
            "/api/auth/login",
            json={"email": "rl@example.com", "password": "wrongpassword"},
        )
        assert blocked_login.status_code == 429

        for i in range(5):
            resp = rl_client.post(
                "/api/auth/register",
                json={
                    "full_name": f"User {i}",
                    "email": f"rl{i}@example.com",
                    "password": "short",
                },
            )
            assert resp.status_code == 400
        blocked_register = rl_client.post(
            "/api/auth/register",
            json={
                "full_name": "User 6",
                "email": "rl6@example.com",
                "password": "short",
            },
        )
        assert blocked_register.status_code == 429

        _db.session.remove()
        _db.drop_all()
