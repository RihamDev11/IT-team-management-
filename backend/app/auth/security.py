"""Password hashing, email/password validation, JWT creation, and token hashing."""

import hashlib
import re
import secrets
import uuid
from datetime import datetime, timezone

import jwt
from flask import current_app
from werkzeug.security import check_password_hash, generate_password_hash

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MIN_PASSWORD_LENGTH = 8


def normalize_email(email: str) -> str:
    """Trim whitespace and lowercase email for consistent uniqueness checks."""
    return email.strip().lower()


def is_valid_email(email: str) -> bool:
    """Basic sanity check for email address format."""
    return bool(email and len(email) <= 255 and EMAIL_REGEX.match(email))


def validate_password(password: str) -> str | None:
    """Return an error message if password fails policy, otherwise None."""
    if not isinstance(password, str) or len(password) < MIN_PASSWORD_LENGTH:
        return f"Password must be at least {MIN_PASSWORD_LENGTH} characters long."
    return None


def hash_password(password: str) -> str:
    """Hash a plaintext password using Werkzeug's salted password hash."""
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    """Verify a plaintext password against a stored hash."""
    return check_password_hash(password_hash, password)


def hash_refresh_token(raw_token: str) -> str:
    """Return the SHA-256 hex digest of a high-entropy refresh token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_refresh_token_value() -> str:
    """Generate a cryptographically secure random refresh token string."""
    return secrets.token_urlsafe(48)


def generate_csrf_token() -> str:
    """Generate a cryptographically secure CSRF token for double-submit cookie mode."""
    return secrets.token_urlsafe(32)


def generate_family_id() -> str:
    """Generate a UUID identifying a refresh-token rotation chain."""
    return str(uuid.uuid4())


def create_access_token(user_id: int, role: str, family_id: str) -> str:
    """Sign a short-lived JWT access token carrying user ID, role, and session family."""
    now = datetime.now(timezone.utc)
    expires = now + current_app.config["JWT_ACCESS_TOKEN_EXPIRES"]
    payload = {
        "sub": str(user_id),
        "role": role,
        "fid": family_id,
        "type": "access",
        "iat": now,
        "exp": expires,
    }
    return jwt.encode(
        payload,
        current_app.config["JWT_SECRET_KEY"],
        algorithm="HS256",
    )


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token; raises jwt.PyJWTError on failure."""
    payload = jwt.decode(
        token,
        current_app.config["JWT_SECRET_KEY"],
        algorithms=["HS256"],
        options={"require": ["sub", "exp", "iat", "type"]},
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Unexpected token type.")
    return payload
