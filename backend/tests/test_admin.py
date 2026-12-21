
"""Tests for system administration endpoints and global role management."""

from app.extensions import db as _db
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.auth.security import hash_refresh_token


def _register_user(client, full_name, email, role="developer"):
    """Register a user and optionally assign a test-only global role."""
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "password123",
        },
        headers={"X-Client-Platform": "native"},
    )

    assert response.status_code == 201

    data = response.get_json()
    user_id = data["user"]["id"]

    # Test setup only. Public registration never accepts privileged roles.
    if role != "developer":
        user = _db.session.get(User, user_id)
        user.role = role
        _db.session.commit()

    headers = {
        "Authorization": f"Bearer {data['access_token']}",
        "X-Client-Platform": "native",
    }

    return data, headers


# ---------------------------------------------------------------------------
# User Listing & Access Control
# ---------------------------------------------------------------------------


def test_admin_can_list_users(client):
    """Administrators can retrieve the paginated user list."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "admin@example.com",
        role="admin",
    )

    _register_user(client, "Developer", "developer@example.com")
    _register_user(
        client,
        "Manager",
        "manager@example.com",
        role="manager",
    )

    response = client.get(
        "/api/admin/users",
        headers=admin_headers,
    )

    assert response.status_code == 200

    body = response.get_json()

    assert body["total"] == 3
    assert len(body["items"]) == 3

    roles = {user["role"] for user in body["items"]}
    assert roles == {"admin", "manager", "developer"}


def test_non_admin_users_cannot_access_admin_endpoints(client):
    """Developers and Managers cannot access system administration."""
    _, developer_headers = _register_user(
        client,
        "Developer",
        "developer@example.com",
    )

    _, manager_headers = _register_user(
        client,
        "Manager",
        "manager@example.com",
        role="manager",
    )

    for headers in (developer_headers, manager_headers):
        list_response = client.get(
            "/api/admin/users",
            headers=headers,
        )

        role_response = client.patch(
            "/api/admin/users/1/role",
            json={"role": "manager"},
            headers=headers,
        )

        assert list_response.status_code == 403
        assert role_response.status_code == 403


# ---------------------------------------------------------------------------
# Role Promotion & Demotion
# ---------------------------------------------------------------------------


def test_admin_can_promote_developer_to_manager(client):
    """An Admin can promote a Developer to Manager."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "promote_admin@example.com",
        role="admin",
    )

    developer_data, _ = _register_user(
        client,
        "Developer",
        "promote_dev@example.com",
    )

    user_id = developer_data["user"]["id"]

    response = client.patch(
        f"/api/admin/users/{user_id}/role",
        json={"role": "manager"},
        headers=admin_headers,
    )

    assert response.status_code == 200

    body = response.get_json()

    assert body["user"]["id"] == user_id
    assert body["user"]["role"] == "manager"

    user = _db.session.get(User, user_id)
    assert user.role == "manager"


def test_admin_can_demote_manager_when_another_manager_exists(client):
    """An Admin can demote a Manager if every workspace retains a Manager."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "demote_admin@example.com",
        role="admin",
    )

    manager_data, manager_headers = _register_user(
        client,
        "First Manager",
        "first_manager@example.com",
        role="manager",
    )

    second_manager_data, _ = _register_user(
        client,
        "Second Manager",
        "second_manager@example.com",
        role="manager",
    )

    workspace_response = client.post(
        "/api/workspaces",
        json={"name": "Engineering Team"},
        headers=manager_headers,
    )

    assert workspace_response.status_code == 201

    workspace_id = workspace_response.get_json()["workspace"]["id"]

    invite_response = client.post(
        f"/api/workspaces/{workspace_id}/members",
        json={"email": second_manager_data["user"]["email"]},
        headers=manager_headers,
    )

    assert invite_response.status_code == 201

    user_id = manager_data["user"]["id"]

    response = client.patch(
        f"/api/admin/users/{user_id}/role",
        json={"role": "developer"},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.get_json()["user"]["role"] == "developer"

    assert _db.session.get(
        User,
        second_manager_data["user"]["id"],
    ).role == "manager"


def test_admin_cannot_demote_last_manager_in_workspace(client):
    """The last active Manager in a workspace cannot be demoted."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "last_admin@example.com",
        role="admin",
    )

    manager_data, manager_headers = _register_user(
        client,
        "Only Manager",
        "only_manager@example.com",
        role="manager",
    )

    workspace_response = client.post(
        "/api/workspaces",
        json={"name": "Protected Workspace"},
        headers=manager_headers,
    )

    assert workspace_response.status_code == 201

    user_id = manager_data["user"]["id"]

    response = client.patch(
        f"/api/admin/users/{user_id}/role",
        json={"role": "developer"},
        headers=admin_headers,
    )

    assert response.status_code == 400
    assert "last active Manager" in response.get_json()["error"]

    assert _db.session.get(User, user_id).role == "manager"


# ---------------------------------------------------------------------------
# Administrator Protection & Validation
# ---------------------------------------------------------------------------


def test_admin_cannot_modify_admin_accounts_or_change_own_role(client):
    """Administrator accounts cannot be changed through the role endpoint."""
    admin_data, admin_headers = _register_user(
        client,
        "Primary Admin",
        "primary_admin@example.com",
        role="admin",
    )

    other_admin_data, _ = _register_user(
        client,
        "Other Admin",
        "other_admin@example.com",
        role="admin",
    )

    # An Admin cannot modify another Admin.
    other_response = client.patch(
        f"/api/admin/users/{other_admin_data['user']['id']}/role",
        json={"role": "developer"},
        headers=admin_headers,
    )

    assert other_response.status_code == 403

    # An Admin cannot change their own role.
    self_response = client.patch(
        f"/api/admin/users/{admin_data['user']['id']}/role",
        json={"role": "developer"},
        headers=admin_headers,
    )

    assert self_response.status_code == 403

    assert _db.session.get(
        User,
        admin_data["user"]["id"],
    ).role == "admin"


def test_admin_role_endpoint_validates_target_and_role(client):
    """Invalid roles and nonexistent user IDs are rejected."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "validation_admin@example.com",
        role="admin",
    )

    developer_data, _ = _register_user(
        client,
        "Developer",
        "validation_dev@example.com",
    )

    user_id = developer_data["user"]["id"]

    for invalid_role in ("admin", "owner", "", None, 123):
        response = client.patch(
            f"/api/admin/users/{user_id}/role",
            json={"role": invalid_role},
            headers=admin_headers,
        )

        assert response.status_code == 400

    missing_user = client.patch(
        "/api/admin/users/999999/role",
        json={"role": "manager"},
        headers=admin_headers,
    )

    assert missing_user.status_code == 404


def test_admin_role_endpoint_handles_unchanged_role(client):
    """Assigning a user's existing role does not cause an unnecessary change."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "unchanged_admin@example.com",
        role="admin",
    )

    developer_data, _ = _register_user(
        client,
        "Developer",
        "unchanged_dev@example.com",
    )

    response = client.patch(
        f"/api/admin/users/{developer_data['user']['id']}/role",
        json={"role": "developer"},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.get_json()["message"] == "User already has this role."


# ---------------------------------------------------------------------------
# Refresh Token Revocation
# ---------------------------------------------------------------------------


def test_role_change_revokes_all_active_refresh_tokens(client):
    """Changing a role revokes all active refresh tokens for that account."""
    _, admin_headers = _register_user(
        client,
        "System Admin",
        "token_admin@example.com",
        role="admin",
    )

    developer_data, _ = _register_user(
        client,
        "Developer",
        "token_dev@example.com",
    )

    user_id = developer_data["user"]["id"]
    original_refresh_token = developer_data["refresh_token"]

    original_record = RefreshToken.query.filter_by(
        token_hash=hash_refresh_token(original_refresh_token),
    ).first()

    assert original_record is not None
    assert original_record.revoked is False

    # Create a second active refresh-token family by logging in again.
    login_response = client.post(
        "/api/auth/login",
        json={
            "email": "token_dev@example.com",
            "password": "password123",
        },
        headers={"X-Client-Platform": "native"},
    )

    assert login_response.status_code == 200

    second_refresh_token = login_response.get_json()["refresh_token"]

    second_record = RefreshToken.query.filter_by(
        token_hash=hash_refresh_token(second_refresh_token),
    ).first()

    assert second_record is not None
    assert second_record.revoked is False

    # Promote the Developer.
    promote_response = client.patch(
        f"/api/admin/users/{user_id}/role",
        json={"role": "manager"},
        headers=admin_headers,
    )

    assert promote_response.status_code == 200

    _db.session.expire_all()

    assert RefreshToken.query.filter_by(
        user_id=user_id,
        revoked=False,
    ).count() == 0

    assert _db.session.get(RefreshToken, original_record.id).revoked is True
    assert _db.session.get(RefreshToken, second_record.id).revoked is True

    # The old refresh token can no longer be used.
    refresh_response = client.post(
        "/api/auth/refresh",
        json={"refresh_token": original_refresh_token},
        headers={"X-Client-Platform": "native"},
    )

    assert refresh_response.status_code == 401


# ---------------------------------------------------------------------------
# Public Registration Security
# ---------------------------------------------------------------------------


def test_public_registration_cannot_assign_privileged_roles(client):
    """Public registration ignores attempts to request Manager or Admin roles."""
    for role in ("manager", "admin"):
        response = client.post(
            "/api/auth/register",
            json={
                "full_name": f"Attempted {role}",
                "email": f"attempt_{role}@example.com",
                "password": "password123",
                "role": role,
            },
            headers={"X-Client-Platform": "native"},
        )

        assert response.status_code == 201
        assert response.get_json()["user"]["role"] == "developer"

        user = User.query.filter_by(
            email=f"attempt_{role}@example.com",
        ).first()

        assert user is not None
        assert user.role == "developer"
