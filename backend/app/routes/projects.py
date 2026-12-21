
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
        "project": g.project.to_dict(),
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
    """Assign an existing workspace member to a project (Manager only)."""
    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")

    if not isinstance(user_id, int) or isinstance(user_id, bool):
        return jsonify({
            "error": "A valid user_id is required.",
        }), 400

    workspace_member = get_workspace_membership(
        g.project.workspace_id,
        user_id,
    )

    if not workspace_member:
        return jsonify({
            "error": "User must be a member of the workspace first.",
        }), 400

    existing = ProjectMember.query.filter_by(
        project_id=project_id,
        user_id=user_id,
    ).first()

    if existing:
        return jsonify({
            "error": "User is already assigned to this project.",
        }), 409

    assignment = ProjectMember(
        project_id=project_id,
        user_id=user_id,
    )

    db.session.add(assignment)
    db.session.commit()

    return jsonify({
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
