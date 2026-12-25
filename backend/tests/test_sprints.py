"""Sprint endpoints and workspace-scoped authorization."""

from app.models.project import Project, ProjectMember
from app.models.workspace import WorkspaceMember
from test_workspaces import _create_workspace, _register_and_headers


def test_project_sprint_creation_and_listing(client, db):
    manager, manager_headers = _register_and_headers(client, "Sprint Manager", "spr-m@example.test", role="manager")
    developer, developer_headers = _register_and_headers(client, "Sprint Developer", "spr-d@example.test")
    workspace = _create_workspace(client, manager_headers)
    project = Project(workspace_id=workspace["id"], name="Delivery")
    db.session.add(project)
    db.session.flush()
    db.session.add(WorkspaceMember(workspace_id=workspace["id"], user_id=developer["id"]))
    db.session.commit()

    path = f"/api/projects/{project.id}/sprints"
    payload = {"name": " Sprint 1 ", "goal": "Ship login", "start_date": "2027-01-04", "end_date": "2027-01-15"}
    details = f"/api/projects/{project.id}"
    assert client.get(details, headers=manager_headers).json["project"]["can_create_sprints"] is True
    assert client.get(path).status_code == 401
    assert client.get(path, headers=developer_headers).status_code == 403
    assert client.get("/api/projects/99999/sprints", headers=manager_headers).status_code == 404
    assert client.post(path, json=[payload], headers=manager_headers).status_code == 400
    for invalid in ({"goal": " "}, {"start_date": "20270104"}, {"end_date": "2027-01-03"}):
        assert client.post(path, json=payload | invalid, headers=manager_headers).status_code == 400

    response = client.post(path, json=payload, headers=manager_headers)
    assert response.status_code == 201
    sprint = response.json["sprint"]
    assert sprint == payload | {"name": "Sprint 1", "id": sprint["id"], "project_id": project.id}

    db.session.add(ProjectMember(project_id=project.id, user_id=developer["id"]))
    db.session.commit()
    assert client.get(details, headers=developer_headers).json["project"]["can_create_sprints"] is False
    assert client.get(path, headers=developer_headers).json["items"] == [sprint]
    assert client.post(path, json=payload, headers=developer_headers).status_code == 403

    # A global Manager without the scoped role cannot create a sprint.
    membership = WorkspaceMember.query.filter_by(workspace_id=workspace["id"], user_id=manager["id"]).one()
    membership.role = "developer"
    db.session.add(ProjectMember(project_id=project.id, user_id=manager["id"]))
    db.session.commit()
    assert client.get(path, headers=manager_headers).status_code == 200
    assert client.post(path, json=payload, headers=manager_headers).status_code == 403
