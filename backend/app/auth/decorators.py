"""Authentication and CSRF decorators for protected Flask routes."""

from functools import wraps

import jwt
from flask import current_app, g, jsonify, request

from app.auth.cookies import verify_csrf_token
from app.auth.security import decode_access_token
from app.extensions import db
from app.models.user import User

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def extract_access_token() -> tuple[str | None, str | None]:
    """Extract JWT access token and its source ('header' or 'cookie')."""
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if token:
            return token, "header"

    cookie_token = request.cookies.get(current_app.config["ACCESS_COOKIE_NAME"])
    if cookie_token:
        return cookie_token, "cookie"

    return None, None


def auth_required(fn):
    """Require a valid JWT access token and an active user account.

    Enforces CSRF double-submit verification on unsafe HTTP methods authenticated
    via browser cookies. Populates `g.current_user` and `g.token_family_id`.
    """

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token, source = extract_access_token()
        if not token:
            return jsonify({"error": "Authentication required."}), 401

        if source == "cookie" and request.method in UNSAFE_METHODS:
            if not verify_csrf_token():
                return jsonify({"error": "Invalid or missing CSRF token."}), 403

        try:
            payload = decode_access_token(token)
            user_id = int(payload["sub"])
        except (jwt.PyJWTError, ValueError, KeyError):
            return jsonify({"error": "Invalid or expired access token."}), 401

        user = db.session.get(User, user_id)
        if not user or not user.is_active:
            return jsonify({"error": "Authentication required."}), 401

        g.current_user = user
        g.token_family_id = payload.get("fid")
        g.auth_source = source
        return fn(*args, **kwargs)

    return wrapper
