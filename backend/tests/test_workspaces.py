
"""Tests for workspaces, workspace members, projects, project members, and RBAC."""

from app.extensions import db as _db
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember


def _register_and_headers(
    client,
    full_name: str,
    email: str,
    password: str = "password123",
    role: str = "developer",
):
    """Register a user and optionally assign a global role for testing."""
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
        },
        headers={"X-Client-Platform": "native"},
    )
    assert resp.status_code == 201

    data = resp.get_json()

    # Test-only role assignment. Public registration remains Developer-only.
    if role != "developer":
        user = _db.session.get(User, data["user"]["id"])
        user.role = role
        _db.session.commit()

    headers = {
        "Authorization": f"Bearer {data['access_token']}",
        "X-Client-Platform": "native",
    }

    return data["user"], headers


def _create_workspace(
    client,
    headers,
    name: str = "Team Alpha",
    description: str = "Core team",
):
    resp = client.post(
        "/api/workspaces",
        json={"name": name, "description": description},
        headers=headers,
    )
    assert resp.status_code == 201
    return resp.get_json()["workspace"]


# ---------------------------------------------------------------------------
# Workspace CRUD & current_user_role
# ---------------------------------------------------------------------------


def test_workspace_crud_and_current_user_role(client):
    """A Manager can create, view, update, and delete a workspace."""
    _, manager_headers = _register_and_headers(
        client,
        "Maya Manager",
        "maya@example.com",
        role="manager",
    )

    ws = _create_workspace(
        client,
        manager_headers,
        name="Product Engineering",
    )

    assert ws["current_user_role"] == "manager"

    list_resp = client.get("/api/workspaces", headers=manager_headers)
    assert list_resp.status_code == 200

    body = list_resp.get_json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == ws["id"]
    assert body["items"][0]["current_user_role"] == "manager"

    detail_resp = client.get(
        f"/api/workspaces/{ws['id']}",
        headers=manager_headers,
    )
    assert detail_resp.status_code == 200
    assert detail_resp.get_json()["workspace"]["current_user_role"] == "manager"

    patch_resp = client.patch(
        f"/api/workspaces/{ws['id']}",
        json={
            "name": "Platform Engineering",
            "description": "Updated",
        },
        headers=manager_headers,
    )

    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["workspace"]["name"] == "Platform Engineering"

    del_resp = client.delete(
        f"/api/workspaces/{ws['id']}",
        headers=manager_headers,
    )

    assert del_resp.status_code == 200
    assert client.get(
        f"/api/workspaces/{ws['id']}",
        headers=manager_headers,
    ).status_code == 404


def test_workspace_validation_errors(client):
    """Invalid workspace names and descriptions return 400 JSON errors."""
    _, headers = _register_and_headers(
        client,
        "Val User",
        "val@example.com",
        role="manager",
    )

    assert client.post(
        "/api/workspaces",
        json={"name": "A"},
        headers=headers,
    ).status_code == 400

    assert client.post(
        "/api/workspaces",
        json={"name": " "},
        headers=headers,
    ).status_code == 400

    assert client.post(
        "/api/workspaces",
        json={
            "name": "Valid Name",
            "description": "x" * 501,
        },
        headers=headers,
    ).status_code == 400


# ---------------------------------------------------------------------------
# Global User.role & Cross-Workspace Isolation
# ---------------------------------------------------------------------------


def test_global_user_role_controls_permissions(client, db):
    """Global User.role controls permissions, not WorkspaceMember.role."""
    _, manager_headers = _register_and_headers(
        client,
        "Owner",
        "owner@example.com",
        role="manager",
    )

    dev_user, dev_headers = _register_and_headers(
        client,
        "Dev User",
        "dev@example.com",
    )

    _, outsider_headers = _register_and_headers(
        client,
        "Outsider",
        "out@example.com",
    )

    ws = _create_workspace(
        client,
        manager_headers,
        name="Secure WS",
    )

    # Outsider is completely blocked.
    assert client.get(
        f"/api/workspaces/{ws['id']}",
        headers=outsider_headers,
    ).status_code == 403

    assert client.get(
        f"/api/workspaces/{ws['id']}/members",
        headers=outsider_headers,
    ).status_code == 403

    assert client.get(
        f"/api/workspaces/{ws['id']}/projects",
        headers=outsider_headers,
    ).status_code == 403

    # Invite the Developer without assigning a workspace-specific role.
    invite = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": "DEV@Example.com"},
        headers=manager_headers,
    )

    assert invite.status_code == 201
    assert invite.get_json()["member"]["role"] == "developer"

    # The global role remains Developer.
    db_dev = db.session.get(User, dev_user["id"])
    assert db_dev.role == "developer"

    # Developer can access the workspace but cannot manage it.
    ws_detail = client.get(
        f"/api/workspaces/{ws['id']}",
        headers=dev_headers,
    )

    assert ws_detail.status_code == 200
    assert ws_detail.get_json()["workspace"]["current_user_role"] == "developer"

    assert client.patch(
        f"/api/workspaces/{ws['id']}",
        json={"name": "Hacked"},
        headers=dev_headers,
    ).status_code == 403

    assert client.delete(
        f"/api/workspaces/{ws['id']}",
        headers=dev_headers,
    ).status_code == 403

    assert client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": "out@example.com"},
        headers=dev_headers,
    ).status_code == 403

    assert client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Unauthorized Project"},
        headers=dev_headers,
    ).status_code == 403

    # Workspace-level role assignment is no longer accepted.
    role_attempt = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={
            "email": "out@example.com",
            "role": "manager",
        },
        headers=manager_headers,
    )

    assert role_attempt.status_code == 400


# ---------------------------------------------------------------------------
# Workspace Members & Last-Manager Protection
# ---------------------------------------------------------------------------


def test_invite_unknown_email_returns_404_without_leaking(client):
    """Inviting a non-existent email returns a generic 404."""
    _, manager_headers = _register_and_headers(
        client,
        "Mgr",
        "mgr@example.com",
        role="manager",
    )

    ws = _create_workspace(client, manager_headers)

    resp = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": "ghost@example.com"},
        headers=manager_headers,
    )

    assert resp.status_code == 404
    assert resp.get_json() == {
        "error": "No user found with that email address."
    }


def test_last_manager_cannot_be_removed_from_workspace(client):
    """The last active Manager cannot be removed from a workspace."""
    manager_user, manager_headers = _register_and_headers(
        client,
        "Solo Manager",
        "solo@example.com",
        role="manager",
    )

    ws = _create_workspace(client, manager_headers)

    # Cannot remove the only Manager from the workspace.
    remove_last_manager = client.delete(
        f"/api/workspaces/{ws['id']}/members/{manager_user['id']}",
        headers=manager_headers,
    )

    assert remove_last_manager.status_code == 400

    # Add another globally-promoted Manager to the workspace.
    second_manager, _ = _register_and_headers(
        client,
        "Second Manager",
        "second@example.com",
        role="manager",
    )

    invite = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": second_manager["email"]},
        headers=manager_headers,
    )

    assert invite.status_code == 201

    # The original Manager can now be removed because another Manager remains.
    remove_manager = client.delete(
        f"/api/workspaces/{ws['id']}/members/{manager_user['id']}",
        headers=manager_headers,
    )

    assert remove_manager.status_code == 200


# ---------------------------------------------------------------------------
# Projects, ProjectMember Visibility & Creator Not Auto-Added
# ---------------------------------------------------------------------------


def test_projects_and_project_member_visibility_rules(client):
    """Managers see all projects; Developers see only assigned projects."""
    _, manager_headers = _register_and_headers(
        client,
        "Mgr",
        "pm_mgr@example.com",
        role="manager",
    )

    dev_user, dev_headers = _register_and_headers(
        client,
        "Dev",
        "pm_dev@example.com",
    )

    outsider_user, _ = _register_and_headers(
        client,
        "Other",
        "pm_other@example.com",
    )

    ws = _create_workspace(
        client,
        manager_headers,
        name="Delivery WS",
    )

    invite = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": dev_user["email"]},
        headers=manager_headers,
    )

    assert invite.status_code == 201

    # Manager creates two projects.
    p1_resp = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={
            "name": "Alpha App",
            "description": "Visible to assigned developer",
        },
        headers=manager_headers,
    )

    p2_resp = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Secret Ops"},
        headers=manager_headers,
    )

    assert p1_resp.status_code == 201
    assert p2_resp.status_code == 201

    p1 = p1_resp.get_json()["project"]
    p2 = p2_resp.get_json()["project"]

    # Creator is NOT automatically added to ProjectMember.
    p1_members = client.get(
        f"/api/projects/{p1['id']}/members",
        headers=manager_headers,
    )

    assert p1_members.status_code == 200
    assert p1_members.get_json()["total"] == 0

    # Manager sees both projects.
    manager_projects = client.get(
        f"/api/workspaces/{ws['id']}/projects",
        headers=manager_headers,
    )

    assert manager_projects.get_json()["total"] == 2

    # Developer sees no projects before assignment.
    dev_projects_before = client.get(
        f"/api/workspaces/{ws['id']}/projects",
        headers=dev_headers,
    )

    assert dev_projects_before.get_json()["total"] == 0
    assert client.get(
        f"/api/projects/{p1['id']}",
        headers=dev_headers,
    ).status_code == 403

    # Cannot add a user who is not a workspace member to a project.
    bad_assign = client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": outsider_user["id"]},
        headers=manager_headers,
    )

    assert bad_assign.status_code == 400

    # Manager assigns Developer to p1 only.
    assign = client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=manager_headers,
    )

    assert assign.status_code == 201

    # Duplicate assignment returns 409.
    duplicate = client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=manager_headers,
    )

    assert duplicate.status_code == 409

    # Developer sees only p1.
    dev_projects_after = client.get(
        f"/api/workspaces/{ws['id']}/projects",
        headers=dev_headers,
    )

    assert dev_projects_after.get_json()["total"] == 1
    assert dev_projects_after.get_json()["items"][0]["id"] == p1["id"]

    assert client.get(
        f"/api/projects/{p1['id']}",
        headers=dev_headers,
    ).status_code == 200

    assert client.get(
        f"/api/projects/{p2['id']}",
        headers=dev_headers,
    ).status_code == 403

    assert client.delete(
        f"/api/projects/{p1['id']}/members/{dev_user['id']}",
        headers=dev_headers,
    ).status_code == 403

    # Removing Developer from workspace cleans up project assignments.
    remove_member = client.delete(
        f"/api/workspaces/{ws['id']}/members/{dev_user['id']}",
        headers=manager_headers,
    )

    assert remove_member.status_code == 200

    assert ProjectMember.query.filter_by(
        project_id=p1["id"],
        user_id=dev_user["id"],
    ).first() is None


# ---------------------------------------------------------------------------
# Cascade Delete & Pagination
# ---------------------------------------------------------------------------


def test_cascade_deletes_on_project_and_workspace(client):
    """Deleting projects and workspaces cascades to child membership rows."""
    _, manager_headers = _register_and_headers(
        client,
        "Mgr",
        "cas_mgr@example.com",
        role="manager",
    )

    dev_user, _ = _register_and_headers(
        client,
        "Dev",
        "cas_dev@example.com",
    )

    ws = _create_workspace(
        client,
        manager_headers,
        name="Cascade WS",
    )

    invite = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": dev_user["email"]},
        headers=manager_headers,
    )

    assert invite.status_code == 201

    p1_resp = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Project One"},
        headers=manager_headers,
    )

    p2_resp = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Project Two"},
        headers=manager_headers,
    )

    assert p1_resp.status_code == 201
    assert p2_resp.status_code == 201

    p1 = p1_resp.get_json()["project"]
    p2 = p2_resp.get_json()["project"]

    client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=manager_headers,
    )

    client.post(
        f"/api/projects/{p2['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=manager_headers,
    )

    # Deleting p1 removes its ProjectMember rows without touching p2.
    assert client.delete(
        f"/api/projects/{p1['id']}",
        headers=manager_headers,
    ).status_code == 200

    assert ProjectMember.query.filter_by(project_id=p1["id"]).count() == 0
    assert ProjectMember.query.filter_by(project_id=p2["id"]).count() == 1

    # Deleting workspace removes all child records.
    assert client.delete(
        f"/api/workspaces/{ws['id']}",
        headers=manager_headers,
    ).status_code == 200

    assert _db.session.get(Workspace, ws["id"]) is None

    assert WorkspaceMember.query.filter_by(
        workspace_id=ws["id"],
    ).count() == 0

    assert Project.query.filter_by(
        workspace_id=ws["id"],
    ).count() == 0

    assert ProjectMember.query.filter_by(
        project_id=p2["id"],
    ).count() == 0


def test_pagination_on_list_endpoints(client):
    """Workspace list supports page and per_page query parameters."""
    _, manager_headers = _register_and_headers(
        client,
        "Pag Manager",
        "pag@example.com",
        role="manager",
    )

    for i in range(5):
        _create_workspace(
            client,
            manager_headers,
            name=f"Workspace {i}",
        )

    resp = client.get(
        "/api/workspaces?page=2&per_page=2",
        headers=manager_headers,
    )

    assert resp.status_code == 200

    data = resp.get_json()

    assert len(data["items"]) == 2
    assert data["page"] == 2
    assert data["per_page"] == 2
    assert data["total"] == 5
    assert data["pages"] == 3
