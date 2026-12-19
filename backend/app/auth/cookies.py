"""Cookie and CSRF helpers for web authentication mode."""

import hmac

from flask import Response, current_app, request


def is_web_client() -> bool:
    """Return True when the caller identifies as the web client.

    Web clients send `X-Client-Platform: web` (and also carry auth cookies).
    """
    return request.headers.get("X-Client-Platform", "").strip().lower() == "web"


def set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
    csrf_token: str,
) -> None:
    """Attach HttpOnly JWT cookies and a JS-readable CSRF cookie to the response.

    The refresh cookie is intentionally scoped to /api/auth/refresh so it is not
    transmitted on ordinary API calls.
    """
    cfg = current_app.config
    access_max_age = int(cfg["JWT_ACCESS_TOKEN_EXPIRES"].total_seconds())
    refresh_max_age = int(cfg["JWT_REFRESH_TOKEN_EXPIRES"].total_seconds())

    response.set_cookie(
        cfg["ACCESS_COOKIE_NAME"],
        access_token,
        max_age=access_max_age,
        httponly=True,
        secure=cfg["COOKIE_SECURE"],
        samesite=cfg["COOKIE_SAMESITE"],
        path=cfg["ACCESS_COOKIE_PATH"],
    )
    response.set_cookie(
        cfg["REFRESH_COOKIE_NAME"],
        refresh_token,
        max_age=refresh_max_age,
        httponly=True,
        secure=cfg["COOKIE_SECURE"],
        samesite=cfg["COOKIE_SAMESITE"],
        path=cfg["REFRESH_COOKIE_PATH"],
    )
    response.set_cookie(
        cfg["CSRF_COOKIE_NAME"],
        csrf_token,
        max_age=refresh_max_age,
        httponly=False,
        secure=cfg["COOKIE_SECURE"],
        samesite=cfg["COOKIE_SAMESITE"],
        path=cfg["CSRF_COOKIE_PATH"],
    )


def clear_auth_cookies(response: Response) -> None:
    """Expire auth and CSRF cookies using the exact paths they were set with."""
    cfg = current_app.config

    response.set_cookie(
        cfg["ACCESS_COOKIE_NAME"],
        "",
        max_age=0,
        expires=0,
        httponly=True,
        secure=cfg["COOKIE_SECURE"],
        samesite=cfg["COOKIE_SAMESITE"],
        path=cfg["ACCESS_COOKIE_PATH"],
    )
    response.set_cookie(
        cfg["REFRESH_COOKIE_NAME"],
        "",
        max_age=0,
        expires=0,
        httponly=True,
        secure=cfg["COOKIE_SECURE"],
        samesite=cfg["COOKIE_SAMESITE"],
        path=cfg["REFRESH_COOKIE_PATH"],
    )
    response.set_cookie(
        cfg["CSRF_COOKIE_NAME"],
        "",
        max_age=0,
        expires=0,
        httponly=False,
        secure=cfg["COOKIE_SECURE"],
        samesite=cfg["COOKIE_SAMESITE"],
        path=cfg["CSRF_COOKIE_PATH"],
    )


def verify_csrf_token() -> bool:
    """Verify the double-submit CSRF cookie against the X-CSRF-Token header."""
    csrf_cookie = request.cookies.get(current_app.config["CSRF_COOKIE_NAME"], "")
    csrf_header = request.headers.get("X-CSRF-Token", "")
    if not csrf_cookie or not csrf_header:
        return False
    return hmac.compare_digest(csrf_cookie, csrf_header)
