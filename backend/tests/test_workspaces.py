"""Tests for workspaces, workspace members, projects, project members, and RBAC."""

from app.extensions import db as _db
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember


def _register_and_headers(client, full_name: str, email: str, password: str = "password123"):
    """Register a user via native mode and return (user_dict, auth_headers)."""
    resp = client.post(
        "/api/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
        headers={"X-Client-Platform": "native"},
    )
    assert resp.status_code == 201
    data = resp.get_json()
    headers = {
        "Authorization": f"Bearer {data['access_token']}",
        "X-Client-Platform": "native",
    }
    return data["user"], headers


def _create_workspace(client, headers, name: str = "Team Alpha", description: str = "Core team"):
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
    """Creator is added as manager and sees current_user_role in list/detail."""
    _, mgr_headers = _register_and_headers(client, "Maya Manager", "maya@example.com")
    ws = _create_workspace(client, mgr_headers, name="Product Engineering")
    assert ws["current_user_role"] == "manager"

    list_resp = client.get("/api/workspaces", headers=mgr_headers)
    assert list_resp.status_code == 200
    body = list_resp.get_json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == ws["id"]
    assert body["items"][0]["current_user_role"] == "manager"

    detail_resp = client.get(f"/api/workspaces/{ws['id']}", headers=mgr_headers)
    assert detail_resp.status_code == 200
    assert detail_resp.get_json()["workspace"]["current_user_role"] == "manager"

    patch_resp = client.patch(
        f"/api/workspaces/{ws['id']}",
        json={"name": "Platform Engineering", "description": "Updated"},
        headers=mgr_headers,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["workspace"]["name"] == "Platform Engineering"

    del_resp = client.delete(f"/api/workspaces/{ws['id']}", headers=mgr_headers)
    assert del_resp.status_code == 200
    assert client.get(f"/api/workspaces/{ws['id']}", headers=mgr_headers).status_code == 404


def test_workspace_validation_errors(client):
    """Invalid workspace names and descriptions return 400 JSON errors."""
    _, headers = _register_and_headers(client, "Val User", "val@example.com")
    assert client.post("/api/workspaces", json={"name": "A"}, headers=headers).status_code == 400
    assert client.post("/api/workspaces", json={"name": " "}, headers=headers).status_code == 400
    assert (
        client.post(
            "/api/workspaces",
            json={"name": "Valid Name", "description": "x" * 501},
            headers=headers,
        ).status_code
        == 400
    )


# ---------------------------------------------------------------------------
# Cross-Workspace Isolation & WorkspaceMember.role vs User.role
# ---------------------------------------------------------------------------


def test_cross_workspace_isolation_and_user_role_ignored(client, db):
    """Permissions use ONLY WorkspaceMember.role — never User.role."""
    _, mgr_headers = _register_and_headers(client, "Owner", "owner@example.com")
    dev_user, dev_headers = _register_and_headers(client, "Dev User", "dev@example.com")
    _, outsider_headers = _register_and_headers(client, "Outsider", "out@example.com")

    # Even if User.role is set to "manager", WorkspaceMember.role="developer" MUST govern access.
    db_dev = db.session.get(User, dev_user["id"])
    db_dev.role = "manager"
    db.session.commit()

    ws = _create_workspace(client, mgr_headers, name="Secure WS")

    # Outsider is completely blocked.
    assert client.get(f"/api/workspaces/{ws['id']}", headers=outsider_headers).status_code == 403
    assert (
        client.get(f"/api/workspaces/{ws['id']}/members", headers=outsider_headers).status_code
        == 403
    )
    assert (
        client.get(f"/api/workspaces/{ws['id']}/projects", headers=outsider_headers).status_code
        == 403
    )

    # Add dev as WorkspaceMember(role="developer").
    invite = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": "DEV@Example.com", "role": "developer"},
        headers=mgr_headers,
    )
    assert invite.status_code == 201
    assert invite.get_json()["member"]["role"] == "developer"

    # Developer sees workspace with current_user_role="developer".
    ws_detail = client.get(f"/api/workspaces/{ws['id']}", headers=dev_headers)
    assert ws_detail.status_code == 200
    assert ws_detail.get_json()["workspace"]["current_user_role"] == "developer"

    # Developer (despite User.role == "manager") is DENIED all manager-only actions.
    assert (
        client.patch(
            f"/api/workspaces/{ws['id']}",
            json={"name": "Hacked"},
            headers=dev_headers,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/workspaces/{ws['id']}", headers=dev_headers).status_code == 403
    assert (
        client.post(
            f"/api/workspaces/{ws['id']}/members",
            json={"email": "out@example.com"},
            headers=dev_headers,
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/workspaces/{ws['id']}/members/{dev_user['id']}",
            json={"role": "manager"},
            headers=dev_headers,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/workspaces/{ws['id']}/projects",
            json={"name": "Unauthorized Project"},
            headers=dev_headers,
        ).status_code
        == 403
    )


# ---------------------------------------------------------------------------
# Workspace Members & Last-Manager Protection
# ---------------------------------------------------------------------------


def test_invite_unknown_email_returns_404_without_leaking(client):
    """Inviting a non-existent email returns a generic 404."""
    _, mgr_headers = _register_and_headers(client, "Mgr", "mgr@example.com")
    ws = _create_workspace(client, mgr_headers)

    resp = client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": "ghost@example.com"},
        headers=mgr_headers,
    )
    assert resp.status_code == 404
    assert resp.get_json() == {"error": "No user found with that email address."}


def test_last_manager_cannot_be_demoted_or_removed(client):
    """Workspace must always keep at least one manager."""
    mgr_user, mgr_headers = _register_and_headers(client, "Solo Mgr", "solo@example.com")
    dev_user, _ = _register_and_headers(client, "Dev Two", "dev2@example.com")
    ws = _create_workspace(client, mgr_headers)

    # Cannot demote or remove sole manager.
    assert (
        client.patch(
            f"/api/workspaces/{ws['id']}/members/{mgr_user['id']}",
            json={"role": "developer"},
            headers=mgr_headers,
        ).status_code
        == 400
    )
    assert (
        client.delete(
            f"/api/workspaces/{ws['id']}/members/{mgr_user['id']}",
            headers=mgr_headers,
        ).status_code
        == 400
    )

    # Add a second manager, then demoting the first succeeds.
    client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": dev_user["email"], "role": "manager"},
        headers=mgr_headers,
    )
    ok_demote = client.patch(
        f"/api/workspaces/{ws['id']}/members/{mgr_user['id']}",
        json={"role": "developer"},
        headers=mgr_headers,
    )
    assert ok_demote.status_code == 200
    assert ok_demote.get_json()["member"]["role"] == "developer"


# ---------------------------------------------------------------------------
# Projects, ProjectMember Visibility & Creator Not Auto-Added
# ---------------------------------------------------------------------------


def test_projects_and_project_member_visibility_rules(client):
    """Creator is NOT auto-added to ProjectMember; devs see only assigned projects."""
    _, mgr_headers = _register_and_headers(client, "Mgr", "pm_mgr@example.com")
    dev_user, dev_headers = _register_and_headers(client, "Dev", "pm_dev@example.com")
    outsider_user, _ = _register_and_headers(client, "Other", "pm_other@example.com")

    ws = _create_workspace(client, mgr_headers, name="Delivery WS")
    client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": dev_user["email"], "role": "developer"},
        headers=mgr_headers,
    )

    # Manager creates two projects.
    p1 = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Alpha App", "description": "Visible to assigned dev"},
        headers=mgr_headers,
    ).get_json()["project"]
    p2 = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Secret Ops"},
        headers=mgr_headers,
    ).get_json()["project"]

    # Creator is NOT auto-added to ProjectMember.
    p1_members = client.get(f"/api/projects/{p1['id']}/members", headers=mgr_headers)
    assert p1_members.status_code == 200
    assert p1_members.get_json()["total"] == 0

    # Manager sees BOTH projects without needing ProjectMember rows.
    mgr_projects = client.get(f"/api/workspaces/{ws['id']}/projects", headers=mgr_headers)
    assert mgr_projects.get_json()["total"] == 2

    # Developer sees ZERO projects before assignment.
    dev_projects_before = client.get(f"/api/workspaces/{ws['id']}/projects", headers=dev_headers)
    assert dev_projects_before.get_json()["total"] == 0
    assert client.get(f"/api/projects/{p1['id']}", headers=dev_headers).status_code == 403

    # Cannot add non-workspace member to project.
    bad_assign = client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": outsider_user["id"]},
        headers=mgr_headers,
    )
    assert bad_assign.status_code == 400

    # Manager assigns dev to p1 only.
    assign = client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=mgr_headers,
    )
    assert assign.status_code == 201

    # Duplicate assignment returns 409.
    dup = client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=mgr_headers,
    )
    assert dup.status_code == 409

    # Developer sees ONLY p1, cannot view p2, cannot manage project members.
    dev_projects_after = client.get(f"/api/workspaces/{ws['id']}/projects", headers=dev_headers)
    assert dev_projects_after.get_json()["total"] == 1
    assert dev_projects_after.get_json()["items"][0]["id"] == p1["id"]
    assert client.get(f"/api/projects/{p1['id']}", headers=dev_headers).status_code == 200
    assert client.get(f"/api/projects/{p2['id']}", headers=dev_headers).status_code == 403
    assert (
        client.delete(
            f"/api/projects/{p1['id']}/members/{dev_user['id']}",
            headers=dev_headers,
        ).status_code
        == 403
    )

    # Removing dev from the parent workspace cleans up their ProjectMember row.
    rm_ws = client.delete(
        f"/api/workspaces/{ws['id']}/members/{dev_user['id']}",
        headers=mgr_headers,
    )
    assert rm_ws.status_code == 200
    assert ProjectMember.query.filter_by(project_id=p1["id"], user_id=dev_user["id"]).first() is None


# ---------------------------------------------------------------------------
# Cascade Delete & Pagination
# ---------------------------------------------------------------------------


def test_cascade_deletes_on_project_and_workspace(client):
    """Deleting a project or workspace cascades to all child membership rows."""
    _, mgr_headers = _register_and_headers(client, "Mgr", "cas_mgr@example.com")
    dev_user, _ = _register_and_headers(client, "Dev", "cas_dev@example.com")

    ws = _create_workspace(client, mgr_headers, name="Cascade WS")
    client.post(
        f"/api/workspaces/{ws['id']}/members",
        json={"email": dev_user["email"], "role": "developer"},
        headers=mgr_headers,
    )
    p1 = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Project One"},
        headers=mgr_headers,
    ).get_json()["project"]
    p2 = client.post(
        f"/api/workspaces/{ws['id']}/projects",
        json={"name": "Project Two"},
        headers=mgr_headers,
    ).get_json()["project"]
    client.post(
        f"/api/projects/{p1['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=mgr_headers,
    )
    client.post(
        f"/api/projects/{p2['id']}/members",
        json={"user_id": dev_user["id"]},
        headers=mgr_headers,
    )

    # Deleting p1 removes its ProjectMember rows without touching p2.
    assert client.delete(f"/api/projects/{p1['id']}", headers=mgr_headers).status_code == 200
    assert ProjectMember.query.filter_by(project_id=p1["id"]).count() == 0
    assert ProjectMember.query.filter_by(project_id=p2["id"]).count() == 1

    # Deleting workspace removes WorkspaceMember, Project, and ProjectMember rows.
    assert client.delete(f"/api/workspaces/{ws['id']}", headers=mgr_headers).status_code == 200
    assert _db.session.get(Workspace, ws["id"]) is None
    assert WorkspaceMember.query.filter_by(workspace_id=ws["id"]).count() == 0
    assert Project.query.filter_by(workspace_id=ws["id"]).count() == 0
    assert ProjectMember.query.filter_by(project_id=p2["id"]).count() == 0


def test_pagination_on_list_endpoints(client):
    """List endpoints support page/per_page query parameters."""
    _, mgr_headers = _register_and_headers(client, "Pag Mgr", "pag@example.com")
    for i in range(5):
        _create_workspace(client, mgr_headers, name=f"Workspace {i}")

    resp = client.get("/api/workspaces?page=2&per_page=2", headers=mgr_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert len(data["items"]) == 2
    assert data["page"] == 2
    assert data["per_page"] == 2
    assert data["total"] == 5
    assert data["pages"] == 3
