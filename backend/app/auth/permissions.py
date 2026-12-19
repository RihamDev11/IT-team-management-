"""Workspace and project RBAC decorators and helpers.

IMPORTANT:
All authorization decisions MUST use `WorkspaceMember.role` (and `ProjectMember`
for developer project visibility). NEVER check `User.role` for permissions —
`User.role` is a default/legacy account field only.
"""

from functools import wraps

from flask import g, jsonify

from app.auth.decorators import auth_required
from app.extensions import db
from app.models.project import Project, ProjectMember
from app.models.workspace import Workspace, WorkspaceMember


def get_workspace_membership(workspace_id: int, user_id: int) -> WorkspaceMember | None:
    """Return the user's WorkspaceMember record for the workspace, or None."""
    return WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user_id,
    ).first()


def is_workspace_manager(membership: WorkspaceMember | None) -> bool:
    """Return True if the WorkspaceMember role grants manager permissions."""
    return membership is not None and membership.role == "manager"


def can_view_project(project: Project, membership: WorkspaceMember) -> bool:
    """Return True if the workspace member may view the given project.

    Managers see all projects in their workspace; developers only see projects
    they have been explicitly assigned to via ProjectMember.
    """
    if is_workspace_manager(membership):
        return True
    return (
        ProjectMember.query.filter_by(
            project_id=project.id,
            user_id=membership.user_id,
        ).first()
        is not None
    )


def require_workspace_member(fn):
    """Require an authenticated user who belongs to `<workspace_id>`.

    Populates `g.workspace` and `g.workspace_membership`.
    Returns 404 if the workspace does not exist, 403 if the user is not a member.
    """

    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        workspace_id = kwargs.get("workspace_id")
        workspace = db.session.get(Workspace, workspace_id)
        if not workspace:
            return jsonify({"error": "Workspace not found."}), 404

        membership = get_workspace_membership(workspace.id, g.current_user.id)
        if not membership:
            return jsonify({"error": "You do not have access to this workspace."}), 403

        g.workspace = workspace
        g.workspace_membership = membership
        return fn(*args, **kwargs)

    return wrapper


def require_workspace_manager(fn):
    """Require an authenticated workspace member whose WorkspaceMember.role is 'manager'.

    Populates `g.workspace` and `g.workspace_membership`.
    Never checks User.role.
    """

    @wraps(fn)
    @require_workspace_member
    def wrapper(*args, **kwargs):
        if not is_workspace_manager(g.workspace_membership):
            return jsonify({"error": "Manager role required for this action."}), 403
        return fn(*args, **kwargs)

    return wrapper


def require_project_access(fn):
    """Require workspace membership and project visibility for `<project_id>`.

    Managers may access any project in their workspace.
    Developers must be explicitly listed in ProjectMember.
    Populates `g.project`, `g.workspace`, and `g.workspace_membership`.
    """

    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        project_id = kwargs.get("project_id")
        project = db.session.get(Project, project_id)
        if not project:
            return jsonify({"error": "Project not found."}), 404

        membership = get_workspace_membership(project.workspace_id, g.current_user.id)
        if not membership:
            return jsonify({"error": "You do not have access to this project."}), 403

        if not can_view_project(project, membership):
            return jsonify({"error": "You do not have access to this project."}), 403

        g.project = project
        g.workspace = db.session.get(Workspace, project.workspace_id)
        g.workspace_membership = membership
        return fn(*args, **kwargs)

    return wrapper


def require_project_manager(fn):
    """Require workspace manager role (`WorkspaceMember.role == 'manager'`) on `<project_id>`."""

    @wraps(fn)
    @require_project_access
    def wrapper(*args, **kwargs):
        if not is_workspace_manager(g.workspace_membership):
            return jsonify({"error": "Manager role required for this action."}), 403
        return fn(*args, **kwargs)

    return wrapper
