
"""Workspace and project RBAC decorators and helpers.

Global User.role determines authorization:
- admin: system administrator
- manager: workspace and project management
- developer: assigned project access

WorkspaceMember determines workspace membership only.
ProjectMember determines developer project visibility.
"""

from functools import wraps

from flask import g, jsonify

from app.auth.decorators import auth_required
from app.extensions import db
from app.models.project import Project, ProjectMember
from app.models.workspace import Workspace, WorkspaceMember


def get_workspace_membership(
    workspace_id: int,
    user_id: int,
) -> WorkspaceMember | None:
    """Return the user's workspace membership, or None."""
    return WorkspaceMember.query.filter_by(
        workspace_id=workspace_id,
        user_id=user_id,
    ).first()


def is_admin(user) -> bool:
    """Return True if the authenticated user is an administrator."""
    return user is not None and user.role == "admin"


def is_manager(user) -> bool:
    """Return True if the authenticated user is a manager."""
    return user is not None and user.role == "manager"


def is_workspace_manager(user) -> bool:
    """Return True if the authenticated user can manage workspaces."""
    return is_admin(user) or is_manager(user)


def can_view_project(
    project: Project,
    membership: WorkspaceMember,
    user,
) -> bool:
    """Check whether a user can view a project.

    Managers can view every project in a workspace.
    Developers can only view explicitly assigned projects.
    Admins are not automatically granted project access.
    """
    if is_manager(user):
        return True

    return (
        ProjectMember.query.filter_by(
            project_id=project.id,
            user_id=user.id,
        ).first()
        is not None
    )


def require_workspace_member(fn):
    """Require authentication and workspace membership.

    Populates:
        g.workspace
        g.workspace_membership
    """

    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        workspace_id = kwargs.get("workspace_id")

        workspace = db.session.get(Workspace, workspace_id)

        if not workspace:
            return jsonify({"error": "Workspace not found."}), 404

        membership = get_workspace_membership(
            workspace.id,
            g.current_user.id,
        )

        if not membership:
            return jsonify({
                "error": "You do not have access to this workspace."
            }), 403

        g.workspace = workspace
        g.workspace_membership = membership

        return fn(*args, **kwargs)

    return wrapper


def require_workspace_manager(fn):
    """Require a global Manager or Admin account.

    The user must also belong to the requested workspace.
    """

    @wraps(fn)
    @require_workspace_member
    def wrapper(*args, **kwargs):
        if not is_workspace_manager(g.current_user):
            return jsonify({
                "error": "Manager or Admin role required for this action."
            }), 403

        return fn(*args, **kwargs)

    return wrapper


def require_project_access(fn):
    """Require workspace membership and project visibility.

    Managers can access every project in their workspace.
    Developers must be explicitly assigned to the project.
    Admins do not automatically receive project access.

    Populates:
        g.project
        g.workspace
        g.workspace_membership
    """

    return _require_project_access(fn, can_view_project)


def require_workspace_role_project_access(fn):
    """Authorize project access using the caller's workspace role."""
    def can_view(project, membership, user):
        return membership.role == "manager" or (
            membership.role == "developer"
            and ProjectMember.query.filter_by(project_id=project.id, user_id=user.id).first() is not None
        )

    return _require_project_access(fn, can_view)


def _require_project_access(fn, can_view):
    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        project_id = kwargs.get("project_id")

        project = db.session.get(Project, project_id)

        if not project:
            return jsonify({"error": "Project not found."}), 404

        workspace = db.session.get(
            Workspace,
            project.workspace_id,
        )

        if not workspace:
            return jsonify({"error": "Workspace not found."}), 404

        membership = get_workspace_membership(
            project.workspace_id,
            g.current_user.id,
        )

        if not membership:
            return jsonify({
                "error": "You do not have access to this project."
            }), 403

        if not can_view(
            project,
            membership,
            g.current_user,
        ):
            return jsonify({
                "error": "You do not have access to this project."
            }), 403

        g.project = project
        g.workspace = workspace
        g.workspace_membership = membership

        return fn(*args, **kwargs)

    return wrapper


def require_project_manager(fn):
    """Require a global Manager account with workspace membership."""

    @wraps(fn)
    @require_project_access
    def wrapper(*args, **kwargs):
        if not is_manager(g.current_user):
            return jsonify({
                "error": "Manager role required for this action."
            }), 403

        return fn(*args, **kwargs)

    return wrapper
