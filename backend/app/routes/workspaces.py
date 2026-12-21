
"""Workspace and WorkspaceMember REST endpoints."""

from flask import Blueprint, g, jsonify, request

from app.auth.decorators import auth_required
from app.auth.permissions import (
    require_workspace_manager,
    require_workspace_member,
)
from app.auth.security import is_valid_email, normalize_email
from app.extensions import db
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.utils.pagination import paginate_query
from app.utils.validation import (
    WORKSPACE_DESC_MAX_LENGTH,
    validate_description,
    validate_name,
)

workspaces_bp = Blueprint(
    "workspaces",
    __name__,
    url_prefix="/api/workspaces",
)


def _count_workspace_managers(workspace_id: int) -> int:
    """Count global Managers who belong to this workspace."""
    return (
        db.session.query(WorkspaceMember)
        .join(User, User.id == WorkspaceMember.user_id)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            User.role == "manager",
            User.is_active.is_(True),
        )
        .count()
    )


@workspaces_bp.get("")
@auth_required
def list_workspaces():
    """List workspaces the current user belongs to."""
    query = (
        db.session.query(Workspace)
        .join(
            WorkspaceMember,
            WorkspaceMember.workspace_id == Workspace.id,
        )
        .filter(
            WorkspaceMember.user_id == g.current_user.id,
        )
        .order_by(
            Workspace.created_at.desc(),
            Workspace.id.desc(),
        )
    )

    data = paginate_query(
        query,
        lambda workspace: workspace.to_dict(
            current_user_role=g.current_user.role,
        ),
    )

    return jsonify(data), 200


@workspaces_bp.post("")
@auth_required
def create_workspace():
    """Create a workspace (Admin or Manager only).

    Creating a workspace does not change the creator's global role.
    """
    if g.current_user.role not in ("admin", "manager"):
        return jsonify({
            "error": "Manager or Admin role required to create a workspace."
        }), 403

    data = request.get_json(silent=True) or {}

    name, name_err = validate_name(
        data.get("name"),
        field_label="Workspace name",
    )

    if name_err:
        return jsonify({"error": name_err}), 400

    description, desc_err = validate_description(
        data.get("description"),
        max_length=WORKSPACE_DESC_MAX_LENGTH,
    )

    if desc_err:
        return jsonify({"error": desc_err}), 400

    workspace = Workspace(
        name=name,
        description=description,
        created_by_id=g.current_user.id,
    )

    db.session.add(workspace)
    db.session.flush()

    # WorkspaceMember.role is retained for database compatibility.
    # It does not grant global Manager permissions.
    membership = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=g.current_user.id,
        role="developer",
    )

    db.session.add(membership)
    db.session.commit()

    return jsonify({
        "workspace": workspace.to_dict(
            current_user_role=g.current_user.role,
        )
    }), 201


@workspaces_bp.get("/<int:workspace_id>")
@require_workspace_member
def get_workspace(workspace_id: int):  # noqa: ARG001
    """Return workspace details."""
    return jsonify({
        "workspace": g.workspace.to_dict(
            current_user_role=g.current_user.role,
        )
    }), 200


@workspaces_bp.patch("/<int:workspace_id>")
@require_workspace_manager
def update_workspace(workspace_id: int):  # noqa: ARG001
    """Update workspace name and/or description."""
    data = request.get_json(silent=True) or {}
    workspace = g.workspace

    if "name" in data:
        name, name_err = validate_name(
            data.get("name"),
            field_label="Workspace name",
        )

        if name_err:
            return jsonify({"error": name_err}), 400

        workspace.name = name

    if "description" in data:
        description, desc_err = validate_description(
            data.get("description"),
            max_length=WORKSPACE_DESC_MAX_LENGTH,
        )

        if desc_err:
            return jsonify({"error": desc_err}), 400

        workspace.description = description

    db.session.commit()

    return jsonify({
        "workspace": workspace.to_dict(
            current_user_role=g.current_user.role,
        )
    }), 200


@workspaces_bp.delete("/<int:workspace_id>")
@require_workspace_manager
def delete_workspace(workspace_id: int):  # noqa: ARG001
    """Delete a workspace and its related members and projects."""
    db.session.delete(g.workspace)
    db.session.commit()

    return jsonify({
        "message": "Workspace deleted.",
    }), 200


@workspaces_bp.get("/<int:workspace_id>/members")
@require_workspace_member
def list_workspace_members(workspace_id: int):
    """List paginated members of a workspace."""
    query = (
        WorkspaceMember.query.filter_by(
            workspace_id=workspace_id,
        )
        .order_by(
            WorkspaceMember.created_at.asc(),
            WorkspaceMember.id.asc(),
        )
    )

    return jsonify(
        paginate_query(query, lambda member: member.to_dict())
    ), 200


@workspaces_bp.post("/<int:workspace_id>/members")
@require_workspace_manager
def add_workspace_member(workspace_id: int):
    """Add an existing user to a workspace by email.

    Global roles cannot be changed through workspace membership.
    Only an Admin can promote a Developer to Manager through the
    separate system-level role-management functionality.
    """
    data = request.get_json(silent=True) or {}

    if "role" in data:
        return jsonify({
            "error": (
                "Workspace membership cannot change global roles. "
                "The role must be managed by an Admin."
            )
        }), 400

    email = normalize_email(str(data.get("email", "")))

    if not is_valid_email(email):
        return jsonify({
            "error": "A valid email address is required.",
        }), 400

    user = User.query.filter_by(
        email=email,
        is_active=True,
    ).first()

    if not user:
        return jsonify({
            "error": "No user found with that email address.",
        }), 404

    existing = WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user.id,
    ).first()

    if existing:
        return jsonify({
            "error": "User is already a member of this workspace.",
        }), 409

    membership = WorkspaceMember(
        workspace_id=workspace_id,
        user_id=user.id,
        role="developer",
    )

    db.session.add(membership)
    db.session.commit()

    return jsonify({
        "member": membership.to_dict(),
    }), 201


@workspaces_bp.delete("/<int:workspace_id>/members/<int:user_id>")
@require_workspace_manager
def remove_workspace_member(workspace_id: int, user_id: int):
    """Remove a member and their project assignments from a workspace.

    This does not change the user's global account role.
    """
    membership = WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user_id,
    ).first()

    if not membership:
        return jsonify({
            "error": "Workspace member not found.",
        }), 404

    user = db.session.get(User, user_id)

    # Prevent removing the last active global Manager from a workspace.
    if (
        user
        and user.role == "manager"
        and user.is_active
        and _count_workspace_managers(workspace_id) <= 1
    ):
        return jsonify({
            "error": "Cannot remove the last Manager from a workspace.",
        }), 400

    # Remove all explicit project assignments in this workspace.
    project_ids = [
        row[0]
        for row in db.session.query(Project.id)
        .filter_by(workspace_id=workspace_id)
        .all()
    ]

    if project_ids:
        ProjectMember.query.filter(
            ProjectMember.project_id.in_(project_ids),
            ProjectMember.user_id == user_id,
        ).delete(synchronize_session=False)

    db.session.delete(membership)
    db.session.commit()

    return jsonify({
        "message": "Member removed from workspace.",
    }), 200
