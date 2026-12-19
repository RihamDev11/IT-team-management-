"""Application configuration loaded from environment variables."""

import os


def _parse_origins(raw: str) -> list[str]:
    """Parse a comma-separated CORS origins string into a clean list."""
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


class Config:
    """Base configuration shared across environments."""

    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-insecure-secret-change-me")
    DEBUG = os.getenv("FLASK_DEBUG", "0") == "1"
    TESTING = False

    DATABASE_URL = os.getenv(
        "DATABASE_URL",
        "postgresql://devflow_user:change_me_local_password@localhost:5432/devflow",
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

    API_VERSION = "0.1.0"


class TestingConfig(Config):
    """Configuration overrides used by pytest."""

    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
