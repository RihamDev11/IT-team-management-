"""Sprint creation and listing for a single project."""

from datetime import date

from flask import Blueprint, g, jsonify, request

from app.auth.permissions import require_workspace_role_project_access
from app.extensions import db
from app.models.sprint import Sprint
from app.utils.pagination import paginate_query
from app.utils.validation import validate_description, validate_name

sprints_bp = Blueprint("sprints", __name__, url_prefix="/api/projects/<int:project_id>/sprints")


def _parse_date(value):
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError("Expected YYYY-MM-DD")
    return parsed


@sprints_bp.get("")
@require_workspace_role_project_access
def list_sprints(project_id: int):
    query = Sprint.query.filter_by(project_id=project_id).order_by(Sprint.start_date.desc(), Sprint.id.desc())
    return jsonify(paginate_query(query, Sprint.to_dict))


@sprints_bp.post("")
@require_workspace_role_project_access
def create_sprint(project_id: int):
    if g.workspace_membership.role != "manager":
        return jsonify({"error": "Workspace Manager role required to create sprints."}), 403

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    name, error = validate_name(data.get("name"), field_label="Sprint name")
    if error:
        return jsonify({"error": error}), 400

    goal, error = validate_description(data.get("goal"), max_length=1000, field_label="Sprint goal")
    if not goal:
        return jsonify({"error": error or "Sprint goal is required."}), 400

    try:
        start_date = _parse_date(data.get("start_date"))
        end_date = _parse_date(data.get("end_date"))
    except (TypeError, ValueError):
        return jsonify({"error": "Start and end dates must use YYYY-MM-DD."}), 400

    if end_date < start_date:
        return jsonify({"error": "End date must be on or after start date."}), 400

    sprint = Sprint(project_id=project_id, name=name, goal=goal, start_date=start_date, end_date=end_date)
    db.session.add(sprint)
    db.session.commit()
    return jsonify({"sprint": sprint.to_dict()}), 201
