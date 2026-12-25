
"""Project and ProjectMember REST endpoints."""

from flask import Blueprint, g, jsonify, request

from app.auth.permissions import (
    get_workspace_membership,
    is_manager,
    require_project_access,
    require_project_manager,
    require_workspace_manager,
    require_workspace_member,
)
from app.extensions import db
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.models.workspace import WorkspaceMember
from app.utils.pagination import paginate_query
from app.utils.validation import (
    PROJECT_DESC_MAX_LENGTH,
    validate_description,
    validate_name,
)

projects_bp = Blueprint("projects", __name__, url_prefix="/api")


@projects_bp.get("/workspaces/<int:workspace_id>/projects")
@require_workspace_member
def list_projects(workspace_id: int):
    """List projects in a workspace.

    Managers see all projects.
    Developers see only projects assigned to them.
    Admins do not automatically receive project access.
    """
    if is_manager(g.current_user):
        query = Project.query.filter_by(
            workspace_id=workspace_id,
        )
    else:
        query = (
            Project.query.join(
                ProjectMember,
                ProjectMember.project_id == Project.id,
            )
            .filter(
                Project.workspace_id == workspace_id,
                ProjectMember.user_id == g.current_user.id,
            )
        )

    query = query.order_by(
        Project.created_at.desc(),
        Project.id.desc(),
    )

    return jsonify(
        paginate_query(query, lambda project: project.to_dict())
    ), 200


@projects_bp.post("/workspaces/<int:workspace_id>/projects")
@require_workspace_manager
def create_project(workspace_id: int):
    """Create a project inside a workspace (Manager only)."""
    if not is_manager(g.current_user):
        return jsonify({
            "error": "Manager role required to create projects."
        }), 403

    data = request.get_json(silent=True) or {}

    name, name_err = validate_name(
        data.get("name"),
        field_label="Project name",
    )

    if name_err:
        return jsonify({"error": name_err}), 400

    description, desc_err = validate_description(
        data.get("description"),
        max_length=PROJECT_DESC_MAX_LENGTH,
    )

    if desc_err:
        return jsonify({"error": desc_err}), 400

    project = Project(
        workspace_id=workspace_id,
        name=name,
        description=description,
        created_by_id=g.current_user.id,
    )

    db.session.add(project)
    db.session.commit()

    return jsonify({"project": project.to_dict()}), 201


@projects_bp.get("/projects/<int:project_id>")
@require_project_access
def get_project(project_id: int):  # noqa: ARG001
    """Return project details."""
    return jsonify({
        "project": {
            **g.project.to_dict(),
            "can_create_sprints": g.workspace_membership.role == "manager",
        },
    }), 200


@projects_bp.patch("/projects/<int:project_id>")
@require_project_manager
def update_project(project_id: int):  # noqa: ARG001
    """Update project name and/or description (Manager only)."""
    data = request.get_json(silent=True) or {}
    project = g.project

    if "name" in data:
        name, name_err = validate_name(
            data.get("name"),
            field_label="Project name",
        )

        if name_err:
            return jsonify({"error": name_err}), 400

        project.name = name

    if "description" in data:
        description, desc_err = validate_description(
            data.get("description"),
            max_length=PROJECT_DESC_MAX_LENGTH,
        )

        if desc_err:
            return jsonify({"error": desc_err}), 400

        project.description = description

    db.session.commit()

    return jsonify({
        "project": project.to_dict(),
    }), 200


@projects_bp.delete("/projects/<int:project_id>")
@require_project_manager
def delete_project(project_id: int):  # noqa: ARG001
    """Delete a project (Manager only)."""
    # TODO: Block project deletion when tasks exist.
    db.session.delete(g.project)
    db.session.commit()

    return jsonify({
        "message": "Project deleted.",
    }), 200


@projects_bp.get("/projects/<int:project_id>/members")
@require_project_access
def list_project_members(project_id: int):
    """List explicitly assigned project members."""
    query = (
        ProjectMember.query.filter_by(project_id=project_id)
        .order_by(
            ProjectMember.created_at.asc(),
            ProjectMember.id.asc(),
        )
    )

    return jsonify(
        paginate_query(query, lambda member: member.to_dict())
    ), 200


@projects_bp.post("/projects/<int:project_id>/members")
@require_project_manager
def add_project_member(project_id: int):
    """Add an existing developer to a project.

    Automatically creates workspace membership if necessary.
    Manager only.
    """
    data = request.get_json(silent=True) or {}

    email = data.get("email")

    if not isinstance(email, str) or not email.strip():
        return jsonify({
            "error": "A valid email address is required.",
        }), 400

    email = email.strip().lower()

    if "@" not in email:
        return jsonify({
            "error": "Please provide a valid email address.",
        }), 400

    # Find the existing account.
    user = User.query.filter(
        db.func.lower(User.email) == email
    ).first()

    if not user:
        return jsonify({
            "error": "No account was found with that email address.",
        }), 404

    if not user.is_active:
        return jsonify({
            "error": "This user account is inactive.",
        }), 400

    if user.role != "developer":
        return jsonify({
            "error": "Only developer accounts can be added to projects.",
        }), 400

    # Prevent duplicate project assignments.
    existing_assignment = ProjectMember.query.filter_by(
        project_id=project_id,
        user_id=user.id,
    ).first()

    if existing_assignment:
        return jsonify({
            "error": "User is already assigned to this project.",
        }), 409

    workspace_id = g.project.workspace_id

    # Automatically create workspace membership if missing.
    workspace_member = get_workspace_membership(
        workspace_id,
        user.id,
    )

    if not workspace_member:
        workspace_member = WorkspaceMember(
            workspace_id=workspace_id,
            user_id=user.id,
            role="developer",
        )

        db.session.add(workspace_member)

    # Assign the developer to the project.
    assignment = ProjectMember(
        project_id=project_id,
        user_id=user.id,
    )

    db.session.add(assignment)
    db.session.commit()

    return jsonify({
        "message": "Developer successfully added to the project.",
        "member": assignment.to_dict(),
    }), 201


@projects_bp.delete("/projects/<int:project_id>/members/<int:user_id>")
@require_project_manager
def remove_project_member(project_id: int, user_id: int):
    """Remove a user's project assignment (Manager only)."""
    assignment = ProjectMember.query.filter_by(
        project_id=project_id,
        user_id=user_id,
    ).first()

    if not assignment:
        return jsonify({
            "error": "Project member not found.",
        }), 404

    db.session.delete(assignment)
    db.session.commit()

    return jsonify({
        "message": "Member removed from project.",
    }), 200
