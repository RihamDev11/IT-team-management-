"""Authentication API endpoints (register, login, refresh, logout, me)."""

from datetime import datetime, timezone

import jwt
from flask import Blueprint, current_app, g, jsonify, make_response, request

from app.auth.cookies import (
    clear_auth_cookies,
    is_web_client,
    set_auth_cookies,
    verify_csrf_token,
)
from app.auth.decorators import auth_required, extract_access_token
from app.auth.security import (
    create_access_token,
    decode_access_token,
    generate_csrf_token,
    generate_family_id,
    generate_refresh_token_value,
    hash_password,
    hash_refresh_token,
    is_valid_email,
    normalize_email,
    validate_password,
    verify_password,
)
from app.extensions import db, limiter
from app.models.refresh_token import RefreshToken
from app.models.user import User

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# Generic error message prevents leaking whether an email exists.
INVALID_CREDENTIALS_MSG = "Invalid email or password."


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _issue_session_tokens(user: User, family_id: str | None = None) -> tuple[str, str, RefreshToken]:
    """Create a fresh access JWT and persisted (hashed) refresh token."""
    fam_id = family_id or generate_family_id()
    raw_refresh = generate_refresh_token_value()
    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(raw_refresh),
        family_id=fam_id,
        expires_at=_utcnow() + current_app.config["JWT_REFRESH_TOKEN_EXPIRES"],
    )
    db.session.add(refresh_record)
    db.session.flush()  # Populate refresh_record.id for rotation linkage.

    access_token = create_access_token(user.id, user.role, fam_id)
    return access_token, raw_refresh, refresh_record


def _revoke_token_family(family_id: str) -> None:
    """Revoke every active refresh token belonging to a rotation chain."""
    now = _utcnow()
    RefreshToken.query.filter_by(family_id=family_id, revoked=False).update(
        {"revoked": True, "revoked_at": now},
        synchronize_session=False,
    )


def _build_auth_response(
    user: User,
    access_token: str,
    raw_refresh: str,
    status_code: int = 200,
):
    """Build platform-appropriate response (HttpOnly cookies on web, JSON tokens on native)."""
    if is_web_client():
        csrf_token = generate_csrf_token()
        response = make_response(
            jsonify({"user": user.to_dict(), "auth_mode": "cookie"}),
            status_code,
        )
        set_auth_cookies(response, access_token, raw_refresh, csrf_token)
        return response

    return (
        jsonify(
            {
                "user": user.to_dict(),
                "auth_mode": "bearer",
                "access_token": access_token,
                "refresh_token": raw_refresh,
                "token_type": "Bearer",
            }
        ),
        status_code,
    )


@auth_bp.post("/register")
@limiter.limit("5 per minute")
def register():
    """Create a new developer account and start an authenticated session."""
    data = request.get_json(silent=True) or {}
    email = normalize_email(str(data.get("email", "")))
    full_name = str(data.get("full_name", "")).strip()
    password = data.get("password", "")

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if not is_valid_email(email):
        return jsonify({"error": "A valid email address is required."}), 400

    password_error = validate_password(password)
    if password_error:
        return jsonify({"error": password_error}), 400

    if User.query.filter_by(email=email).first() is not None:
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        email=email,
        full_name=full_name,
        password_hash=hash_password(password),
        role="developer",
        is_active=True,
    )
    db.session.add(user)
    db.session.flush()

    access_token, raw_refresh, _ = _issue_session_tokens(user)
    db.session.commit()

    return _build_auth_response(user, access_token, raw_refresh, status_code=201)


@auth_bp.post("/login")
@limiter.limit("5 per minute")
def login():
    """Authenticate an existing user with a generic error on any failure."""
    data = request.get_json(silent=True) or {}
    email = normalize_email(str(data.get("email", "")))
    password = data.get("password", "")

    if not email or not isinstance(password, str) or not password:
        return jsonify({"error": INVALID_CREDENTIALS_MSG}), 401

    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(user.password_hash, password) or not user.is_active:
        return jsonify({"error": INVALID_CREDENTIALS_MSG}), 401

    access_token, raw_refresh, _ = _issue_session_tokens(user)
    db.session.commit()

    return _build_auth_response(user, access_token, raw_refresh, status_code=200)


@auth_bp.post("/refresh")
def refresh():
    """Rotate a valid refresh token and detect token reuse across the family."""
    refresh_cookie_name = current_app.config["REFRESH_COOKIE_NAME"]
    cookie_refresh = request.cookies.get(refresh_cookie_name)
    data = request.get_json(silent=True) or {}
    body_refresh = data.get("refresh_token")

    using_cookie = is_web_client() or (cookie_refresh is not None and not body_refresh)
    raw_refresh = cookie_refresh if using_cookie else body_refresh

    if using_cookie and not verify_csrf_token():
        return jsonify({"error": "Invalid or missing CSRF token."}), 403

    if not raw_refresh or not isinstance(raw_refresh, str):
        return jsonify({"error": "Refresh token required."}), 401

    token_record = RefreshToken.query.filter_by(
        token_hash=hash_refresh_token(raw_refresh)
    ).first()
    if not token_record:
        response = make_response(jsonify({"error": "Invalid refresh token."}), 401)
        if using_cookie:
            clear_auth_cookies(response)
        return response

    # Reuse detection: presenting an already-revoked token compromises the whole family.
    if token_record.revoked:
        _revoke_token_family(token_record.family_id)
        db.session.commit()
        response = make_response(
            jsonify({"error": "Refresh token reuse detected. Please log in again."}),
            401,
        )
        if using_cookie:
            clear_auth_cookies(response)
        return response

    if token_record.is_expired():
        token_record.revoked = True
        token_record.revoked_at = _utcnow()
        db.session.commit()
        response = make_response(jsonify({"error": "Refresh token expired."}), 401)
        if using_cookie:
            clear_auth_cookies(response)
        return response

    user = db.session.get(User, token_record.user_id)
    if not user or not user.is_active:
        _revoke_token_family(token_record.family_id)
        db.session.commit()
        response = make_response(jsonify({"error": "Authentication required."}), 401)
        if using_cookie:
            clear_auth_cookies(response)
        return response

    # Rotate: revoke the old token and issue a linked replacement in the same family.
    new_access, new_raw_refresh, new_record = _issue_session_tokens(
        user,
        family_id=token_record.family_id,
    )
    token_record.revoked = True
    token_record.revoked_at = _utcnow()
    token_record.replaced_by_id = new_record.id
    db.session.commit()

    return _build_auth_response(user, new_access, new_raw_refresh, status_code=200)


@auth_bp.post("/logout")
def logout():
    """Revoke the session's refresh token family in DB and clear auth cookies."""
    access_token, source = extract_access_token()
    web_mode = is_web_client() or source == "cookie"

    # Protect cookie-based logout from cross-site logout CSRF attacks.
    if source == "cookie" and not verify_csrf_token():
        return jsonify({"error": "Invalid or missing CSRF token."}), 403

    family_ids_to_revoke: set[str] = set()

    # 1) Native clients (or callers passing refresh_token explicitly) revoke its family.
    data = request.get_json(silent=True) or {}
    raw_refresh = data.get("refresh_token") or request.cookies.get(
        current_app.config["REFRESH_COOKIE_NAME"]
    )
    if raw_refresh and isinstance(raw_refresh, str):
        record = RefreshToken.query.filter_by(
            token_hash=hash_refresh_token(raw_refresh)
        ).first()
        if record:
            family_ids_to_revoke.add(record.family_id)

    # 2) Web cookie mode scopes refresh_token to /api/auth/refresh, so logout also
    #    revokes the session family identified by the access token's `fid` claim.
    if access_token:
        try:
            payload = decode_access_token(access_token)
            fid = payload.get("fid")
            if fid:
                family_ids_to_revoke.add(fid)
        except jwt.PyJWTError:
            pass

    if family_ids_to_revoke:
        for fid in family_ids_to_revoke:
            _revoke_token_family(fid)
        db.session.commit()

    response = make_response(jsonify({"message": "Logged out."}), 200)
    if web_mode:
        clear_auth_cookies(response)
    return response


@auth_bp.get("/me")
@auth_required
def me():
    """Return the currently authenticated user's profile."""
    return jsonify({"user": g.current_user.to_dict()}), 200
