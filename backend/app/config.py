"""Application configuration loaded from environment variables."""

import os
from datetime import timedelta

from dotenv import load_dotenv

# Load .env before Config class attributes read os.getenv().
# Existing process environment variables still take precedence (override=False).
load_dotenv()

DEFAULT_SECRET_KEY = "dev-only-insecure-secret-change-me"
DEFAULT_JWT_SECRET_KEY = "dev-only-insecure-jwt-secret-change-me"

_INSECURE_SECRET_PLACEHOLDERS = {
    "",
    DEFAULT_SECRET_KEY,
    DEFAULT_JWT_SECRET_KEY,
    "replace_with_a_long_random_secret",
    "replace_with_a_different_long_random_secret",
    "change-me",
    "changeme",
}


def _parse_origins(raw: str) -> list[str]:
    """Parse a comma-separated CORS origins string into a clean list."""
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _parse_bool(raw: str | None, default: bool) -> bool:
    """Parse a boolean environment variable."""
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _is_production_env() -> bool:
    """Detect whether the runtime environment is configured as production."""
    env = (
        os.getenv("FLASK_ENV")
        or os.getenv("APP_ENV")
        or os.getenv("ENV")
        or "development"
    )
    return env.strip().lower() == "production"


def validate_production_secrets(config: dict) -> None:
    """Refuse to start in production when secret keys are missing or defaults."""
    if not config.get("IS_PRODUCTION"):
        return

    secret_key = (config.get("SECRET_KEY") or "").strip()
    jwt_secret_key = (config.get("JWT_SECRET_KEY") or "").strip()

    if secret_key in _INSECURE_SECRET_PLACEHOLDERS:
        raise RuntimeError(
            "Refusing to start in production with a missing or default SECRET_KEY."
        )
    if jwt_secret_key in _INSECURE_SECRET_PLACEHOLDERS:
        raise RuntimeError(
            "Refusing to start in production with a missing or default JWT_SECRET_KEY."
        )


class Config:
    """Base configuration shared across environments."""

    IS_PRODUCTION = _is_production_env()
    DEBUG = _parse_bool(os.getenv("FLASK_DEBUG"), default=False) and not IS_PRODUCTION
    TESTING = False

    SECRET_KEY = os.getenv("SECRET_KEY", DEFAULT_SECRET_KEY)
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", DEFAULT_JWT_SECRET_KEY)

    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        minutes=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES_MINUTES", "15"))
    )
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        days=int(os.getenv("JWT_REFRESH_TOKEN_EXPIRES_DAYS", "7"))
    )

    # Cookie settings for web auth mode.
    ACCESS_COOKIE_NAME = "access_token"
    REFRESH_COOKIE_NAME = "refresh_token"
    CSRF_COOKIE_NAME = "csrf_token"
    ACCESS_COOKIE_PATH = "/api"
    REFRESH_COOKIE_PATH = "/api/auth/refresh"
    CSRF_COOKIE_PATH = "/"
    COOKIE_SECURE = _parse_bool(os.getenv("COOKIE_SECURE"), default=IS_PRODUCTION)
    COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "Lax")

    # Database
    DATABASE_URL = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://devflow_user:change_me_local_password@localhost:5432/devflow",
    )
    SQLALCHEMY_DATABASE_URI = DATABASE_URL
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Origins allowed to send credentialed cross-origin requests (web HttpOnly cookies).
    CORS_ORIGINS = _parse_origins(
        os.getenv(
            "CORS_ORIGINS",
            "http://localhost:8081,http://localhost:19006,http://127.0.0.1:8081",
        )
    )

    # Rate limiting (use Redis URI in production)
    RATELIMIT_ENABLED = True
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True

    API_VERSION = "0.3.0"


class TestingConfig(Config):
    """Configuration overrides used by pytest."""

    IS_PRODUCTION = False
    TESTING = True
    DEBUG = False
    SECRET_KEY = "test-secret-key-not-for-production-use"
    JWT_SECRET_KEY = "test-jwt-secret-key-not-for-production-use"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    COOKIE_SECURE = False
    # Disabled by default in tests; dedicated rate-limit tests turn this on.
    RATELIMIT_ENABLED = False
