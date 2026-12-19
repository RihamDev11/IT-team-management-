"""Workspace and WorkspaceMember REST endpoints."""

from flask import Blueprint, g, jsonify, request

from app.auth.decorators import auth_required
from app.auth.permissions import require_workspace_manager, require_workspace_member
from app.auth.security import is_valid_email, normalize_email
from app.extensions import db
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.models.workspace import VALID_WORKSPACE_ROLES, Workspace, WorkspaceMember
from app.utils.pagination import paginate_query
from app.utils.validation import (
    WORKSPACE_DESC_MAX_LENGTH,
    validate_description,
    validate_name,
)

workspaces_bp = Blueprint("workspaces", __name__, url_prefix="/api/workspaces")


def _count_managers(workspace_id: int) -> int:
    return WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        role="manager",
    ).count()


@workspaces_bp.get("")
@auth_required
def list_workspaces():
    """List workspaces the current user belongs to, including their role in each."""
    query = (
        db.session.query(Workspace, WorkspaceMember.role)
        .join(WorkspaceMember, WorkspaceMember.workspace_id == Workspace.id)
        .filter(WorkspaceMember.user_id == g.current_user.id)
        .order_by(Workspace.created_at.desc(), Workspace.id.desc())
    )
    data = paginate_query(
        query,
        lambda row: row[0].to_dict(current_user_role=row[1]),
    )
    return jsonify(data), 200


@workspaces_bp.post("")
@auth_required
def create_workspace():
    """Create a new workspace and assign the creator as its manager."""
    data = request.get_json(silent=True) or {}
    name, name_err = validate_name(data.get("name"), field_label="Workspace name")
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

    membership = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=g.current_user.id,
        role="manager",
    )
    db.session.add(membership)
    db.session.commit()

    return jsonify({"workspace": workspace.to_dict(current_user_role="manager")}), 201


@workspaces_bp.get("/<int:workspace_id>")
@require_workspace_member
def get_workspace(workspace_id: int):  # noqa: ARG001
    """Return workspace details along with the caller's workspace role."""
    return (
        jsonify(
            {
                "workspace": g.workspace.to_dict(
                    current_user_role=g.workspace_membership.role
                )
            }
        ),
        200,
    )


@workspaces_bp.patch("/<int:workspace_id>")
@require_workspace_manager
def update_workspace(workspace_id: int):  # noqa: ARG001
    """Update workspace name and/or description (workspace manager only)."""
    data = request.get_json(silent=True) or {}
    workspace = g.workspace

    if "name" in data:
        name, name_err = validate_name(data.get("name"), field_label="Workspace name")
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
    return (
        jsonify(
            {
                "workspace": workspace.to_dict(
                    current_user_role=g.workspace_membership.role
                )
            }
        ),
        200,
    )


@workspaces_bp.delete("/<int:workspace_id>")
@require_workspace_manager
def delete_workspace(workspace_id: int):  # noqa: ARG001
    """Delete a workspace and cascade-delete its members and projects (manager only)."""
    db.session.delete(g.workspace)
    db.session.commit()
    return jsonify({"message": "Workspace deleted."}), 200


@workspaces_bp.get("/<int:workspace_id>/members")
@require_workspace_member
def list_workspace_members(workspace_id: int):
    """List paginated members of a workspace (any workspace member)."""
    query = (
        WorkspaceMember.query.filter_by(workspace_id=workspace_id)
        .order_by(WorkspaceMember.created_at.asc(), WorkspaceMember.id.asc())
    )
    return jsonify(paginate_query(query, lambda m: m.to_dict())), 200


@workspaces_bp.post("/<int:workspace_id>/members")
@require_workspace_manager
def add_workspace_member(workspace_id: int):
    """Invite/add an existing user to a workspace by email (manager only).

    Returns 404 if the email does not match a registered account without
    exposing details about other users.
    """
    data = request.get_json(silent=True) or {}
    email = normalize_email(str(data.get("email", "")))
    if not is_valid_email(email):
        return jsonify({"error": "A valid email address is required."}), 400

    role = str(data.get("role", "developer")).strip().lower()
    if role not in VALID_WORKSPACE_ROLES:
        return jsonify({"error": "Role must be either 'manager' or 'developer'."}), 400

    user = User.query.filter_by(email=email, is_active=True).first()
    if not user:
        return jsonify({"error": "No user found with that email address."}), 404

    existing = WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user.id,
    ).first()
    if existing:
        return jsonify({"error": "User is already a member of this workspace."}), 409

    membership = WorkspaceMember(
        workspace_id=workspace_id,
        user_id=user.id,
        role=role,
    )
    db.session.add(membership)
    db.session.commit()
    return jsonify({"member": membership.to_dict()}), 201


@workspaces_bp.patch("/<int:workspace_id>/members/<int:user_id>")
@require_workspace_manager
def update_workspace_member(workspace_id: int, user_id: int):
    """Change a member's WorkspaceMember.role (manager only; protects last manager)."""
    data = request.get_json(silent=True) or {}
    new_role = str(data.get("role", "")).strip().lower()
    if new_role not in VALID_WORKSPACE_ROLES:
        return jsonify({"error": "Role must be either 'manager' or 'developer'."}), 400

    membership = WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user_id,
    ).first()
    if not membership:
        return jsonify({"error": "Workspace member not found."}), 404

    if membership.role == "manager" and new_role != "manager":
        if _count_managers(workspace_id) <= 1:
            return jsonify({"error": "Cannot demote the last manager of a workspace."}), 400

    membership.role = new_role
    db.session.commit()
    return jsonify({"member": membership.to_dict()}), 200


@workspaces_bp.delete("/<int:workspace_id>/members/<int:user_id>")
@require_workspace_manager
def remove_workspace_member(workspace_id: int, user_id: int):
    """Remove a member from a workspace and any of its projects (manager only)."""
    membership = WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user_id,
    ).first()
    if not membership:
        return jsonify({"error": "Workspace member not found."}), 404

    if membership.role == "manager" and _count_managers(workspace_id) <= 1:
        return jsonify({"error": "Cannot remove the last manager of a workspace."}), 400

    # Clean up explicit project assignments inside this workspace.
    project_ids = [
        row[0]
        for row in db.session.query(Project.id).filter_by(workspace_id=workspace_id).all()
    ]
    if project_ids:
        ProjectMember.query.filter(
            ProjectMember.project_id.in_(project_ids),
            ProjectMember.user_id == user_id,
        ).delete(synchronize_session=False)

    db.session.delete(membership)
    db.session.commit()
    return jsonify({"message": "Member removed from workspace."}), 200
