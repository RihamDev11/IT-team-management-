
"""System administration endpoints."""

from datetime import datetime, timezone
from functools import wraps

from flask import Blueprint, g, jsonify, request

from app.auth.decorators import auth_required
from app.auth.permissions import is_admin
from app.extensions import db
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.models.workspace import WorkspaceMember
from app.utils.pagination import paginate_query


admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def _utcnow() -> datetime:
    """Return the current UTC datetime."""
    return datetime.now(timezone.utc)


def require_admin(fn):
    """Require an authenticated system administrator."""

    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        if not is_admin(g.current_user):
            return jsonify({
                "error": "Administrator role required.",
            }), 403

        return fn(*args, **kwargs)

    return wrapper


def _revoke_user_refresh_tokens(user_id: int) -> None:
    """Revoke every active refresh token belonging to a user."""
    now = _utcnow()

    RefreshToken.query.filter_by(
        user_id=user_id,
        revoked=False,
    ).update(
        {
            "revoked": True,
            "revoked_at": now,
        },
        synchronize_session=False,
    )


def _is_last_manager_in_any_workspace(user_id: int) -> bool:
    """Check whether this user is the only active Manager in a workspace."""

    workspace_ids = (
        db.session.query(WorkspaceMember.workspace_id)
        .filter_by(user_id=user_id)
        .all()
    )

    for (workspace_id,) in workspace_ids:
        other_manager_count = (
            db.session.query(User.id)
            .join(
                WorkspaceMember,
                WorkspaceMember.user_id == User.id,
            )
            .filter(
                WorkspaceMember.workspace_id == workspace_id,
                User.id != user_id,
                User.role == "manager",
                User.is_active.is_(True),
            )
            .count()
        )

        if other_manager_count == 0:
            return True

    return False


@admin_bp.get("/users")
@require_admin
def list_users():
    """List all user accounts for system administration."""

    query = User.query.order_by(
        User.created_at.desc(),
        User.id.desc(),
    )

    return jsonify(
        paginate_query(query, lambda user: user.to_dict())
    ), 200


@admin_bp.patch("/users/<int:user_id>/role")
@require_admin
def update_user_role(user_id: int):
    """Promote a Developer or demote a Manager."""

    data = request.get_json(silent=True) or {}
    new_role = data.get("role")

    if not isinstance(new_role, str) or new_role not in (
        "manager",
        "developer",
    ):
        return jsonify({
            "error": "Role must be either 'manager' or 'developer'.",
        }), 400

    target_user = db.session.get(User, user_id)

    if not target_user:
        return jsonify({
            "error": "User not found.",
        }), 404

    if target_user.role == "admin":
        return jsonify({
            "error": "Administrator accounts cannot be modified through this endpoint.",
        }), 403

    if target_user.role not in ("manager", "developer"):
        return jsonify({
            "error": "The user's current role is invalid.",
        }), 400

    if target_user.id == g.current_user.id:
        return jsonify({
            "error": "You cannot change your own role.",
        }), 403

    if target_user.role == new_role:
        return jsonify({
            "message": "User already has this role.",
            "user": target_user.to_dict(),
        }), 200

    # Do not leave any workspace without an active Manager.
    if (
        target_user.role == "manager"
        and new_role == "developer"
        and target_user.is_active
        and _is_last_manager_in_any_workspace(target_user.id)
    ):
        return jsonify({
            "error": "This user is the last active Manager in at least one workspace.",
        }), 400

    old_role = target_user.role
    target_user.role = new_role
    WorkspaceMember.query.filter_by(user_id=target_user.id, role=old_role).update(
        {WorkspaceMember.role: new_role}
    )

    # Invalidate refresh sessions issued under the previous role.
    _revoke_user_refresh_tokens(target_user.id)

    db.session.commit()

    return jsonify({
        "message": f"User role changed from {old_role} to {new_role}.",
        "user": target_user.to_dict(),
    }), 200
