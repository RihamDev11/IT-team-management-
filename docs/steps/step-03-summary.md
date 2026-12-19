# Step 3 Summary — Housekeeping (Part A) & Backend Workspaces/Projects/Roles (Part B)

> This summary covers **Part A (Housekeeping)** and **Part B (Step 3 Backend)**. Part C (Frontend) and Part D (Full Docs + OpenAPI) will be appended once approved and built.

---

## Layer 1 — For Humans

### What was built and why
First, in **Part A (Housekeeping)**, we aligned the database driver with modern PostgreSQL tooling (`psycopg` v3 instead of `psycopg2`), locked the `query-string` package to version `7.1.3` so Expo Router never breaks on updates, added a Windows PowerShell Troubleshooting section to the README, and created `AGENTS.md` to store all project rules in one place.

Then, in **Part B (Step 3 Backend)**, we built the server-side foundation for **workspaces**, **team members with roles**, and **projects**. A workspace is a shared space for a team (like a company or university group), and inside it a manager can create projects and decide which team members can see each project. Every permission rule is checked directly on the Flask server — never only hidden in the app UI.

### What you can do now (and what each role can or cannot do)
- **Any signed-in user**:
  - Create a workspace (you automatically become its `manager`).
  - See the list of workspaces you belong to, along with your role in each.
- **Workspace Manager (`WorkspaceMember.role = "manager"`)**:
  - Edit or delete the workspace (deleting a workspace also deletes all its members and projects).
  - Invite registered users by email as `manager` or `developer`.
  - Change member roles and remove members (except the **last manager**, so a workspace is never left without a manager).
  - Create, edit, and delete any project in the workspace, and view **all** projects in that workspace automatically.
  - Assign workspace members to projects (or remove them from projects).
- **Workspace Developer (`WorkspaceMember.role = "developer"`)**:
  - View the workspace details and member list.
  - View **only** the projects they have been explicitly assigned to.
  - Cannot edit/delete workspaces, invite/change/remove members, create/edit/delete projects, or manage project assignments (the API responds with HTTP `403 Forbidden`).

### Key decisions and why
- **Workspace roles live on `WorkspaceMember.role`, not `User.role`**: A person can be a `manager` in one workspace and a `developer` in another. Checking `User.role` would give them wrong permissions across teams.
- **Project creator is NOT auto-added to `ProjectMember`**: Managers already see every project in their workspace, so `ProjectMember` stays strictly a list of people explicitly assigned to a project.
- **Unknown email invite returns a simple `404`**: If a manager invites an email that has no account, the API says *"No user found with that email address."* without revealing anything about other users.
- **Removing someone from a workspace also removes them from that workspace's projects**: Keeps permissions consistent so a removed user can't remain listed on a project.
- **Pagination on list endpoints**: Lists return pages (`page`, `per_page`, `total`, `pages`) so responses stay fast as teams grow.

### How to test it manually (step by step)
1. Update `backend/.env` so `DATABASE_URL` starts with `postgresql+psycopg://`.
2. Ensure Docker PostgreSQL is running (`docker compose up -d` from repo root).
3. In `backend/` with `.venv` active, run `$env:FLASK_APP = "run:app"` then `flask db upgrade` and `flask db current` (should show `af27769fc9bc (head)`).
4. Start Flask with `python run.py`.
5. Register two users (Alice and Bob) via `POST /api/auth/register`.
6. Using Alice's token, call `POST /api/workspaces` to create a workspace — verify `current_user_role` is `"manager"`.
7. Invite Bob by email as `"developer"` (`POST /api/workspaces/<id>/members`).
8. Create a project as Alice (`POST /api/workspaces/<id>/projects`).
9. List projects as Bob (`GET /api/workspaces/<id>/projects`) — Bob sees `0` projects.
10. Assign Bob to the project (`POST /api/projects/<project_id>/members` with Bob's `user_id`) — now Bob sees `1` project.
11. Try deleting the project or inviting someone as Bob — Flask returns `403`.

### Known limitations and what comes next
- The **frontend UI** for workspaces, projects, members, and role-based navigation is not built yet — that is **Part C**.
- Deleting a project currently deletes it unconditionally; blocking deletion when tasks exist is deferred to **Step 4** (marked with a `TODO` comment in code).
- Full documentation files (`docs/architecture.md`, `docs/database.md`, `docs/api.md`, `docs/permissions.md`, `docs/setup.md`, `docs/testing.md`, `docs/progress.md`, `docs/decisions/`, `docs/user-guide.md`, `docs/demo-script.md`, and `/api/docs` Swagger/OpenAPI) come in **Part D**.

---

## Layer 2 — For AI Agents and Developers

### Files created or changed
**Part A (Housekeeping)**
- `backend/requirements.txt` — replaced `psycopg2-binary==2.9.10` with `psycopg[binary]==3.3.10`.
- `backend/.env.example` — changed `DATABASE_URL` scheme to `postgresql+psycopg://`.
- `backend/app/config.py` — updated default `DATABASE_URL` scheme to `postgresql+psycopg://`.
- `app/package.json` & `app/package-lock.json` — pinned `"query-string": "7.1.3"` (exact).
- `README.md` — added Windows PowerShell Troubleshooting section.
- `AGENTS.md` — created project rules, context, Documentation Rule, Step Summary Rule, and Current State.

**Part B (Step 3 Backend)**
- `backend/app/models/user.py` — added comment warning never to use `User.role` for authorization.
- `backend/app/models/workspace.py` — added `Workspace` and `WorkspaceMember` models (`uq_workspace_member`).
- `backend/app/models/project.py` — added `Project` (with Step 4 delete TODO) and `ProjectMember` (`uq_project_member`).
- `backend/app/models/__init__.py` — exported all 6 models for Alembic discovery.
- `backend/app/auth/permissions.py` — RBAC helpers/decorators (`require_workspace_member`, `require_workspace_manager`, `require_project_access`, `require_project_manager`, `can_view_project`).
- `backend/app/utils/__init__.py` — utility package marker.
- `backend/app/utils/pagination.py` — `get_pagination_params()` and `paginate_query()` (`page=1`, `per_page=20`, max `100`).
- `backend/app/utils/validation.py` — `validate_name()` (2–120 chars) and `validate_description()`.
- `backend/app/routes/workspaces.py` — workspace and workspace-member REST endpoints.
- `backend/app/routes/projects.py` — project and project-member REST endpoints.
- `backend/app/__init__.py` — registered `workspaces_bp` and `projects_bp`; added JSON `404`/`405` error handlers.
- `backend/app/config.py` & `backend/tests/test_health.py` — bumped `API_VERSION` to `0.3.0`.
- `backend/migrations/versions/af27769fc9bc_add_workspaces_workspace_members_.py` — incremental Alembic migration from `10f9d310c56c`.
- `backend/tests/test_workspaces.py` — comprehensive RBAC, isolation, visibility, cascade, validation, and pagination tests.

### Data model
- **`workspaces`**: `id` PK, `name` String(120) NN, `description` String(500) NULL, `created_by_id` FK(`users.id` ON DELETE SET NULL) indexed, `created_at` TIMESTAMPTZ NN. ORM cascades `all, delete-orphan` to `members` and `projects`.
- **`workspace_members`**: `id` PK, `workspace_id` FK(`workspaces.id` ON DELETE CASCADE) indexed NN, `user_id` FK(`users.id` ON DELETE CASCADE) indexed NN, `role` String(32) NN default `'developer'`, `created_at` TIMESTAMPTZ NN. Unique: `uq_workspace_member(workspace_id, user_id)`.
- **`projects`**: `id` PK, `workspace_id` FK(`workspaces.id` ON DELETE CASCADE) indexed NN, `name` String(120) NN, `description` String(1000) NULL, `created_by_id` FK(`users.id` ON DELETE SET NULL) indexed, `created_at` TIMESTAMPTZ NN. ORM cascades `all, delete-orphan` to `members`.
- **`project_members`**: `id` PK, `project_id` FK(`projects.id` ON DELETE CASCADE) indexed NN, `user_id` FK(`users.id` ON DELETE CASCADE) indexed NN, `created_at` TIMESTAMPTZ NN. Unique: `uq_project_member(project_id, user_id)`.

### Endpoints
| Method | Path | Required Role | Success | Errors |
|---|---|---|---|---|
| `GET` | `/api/workspaces` | Authenticated | `200` (paginated, includes `current_user_role`) | `401` |
| `POST` | `/api/workspaces` | Authenticated | `201` (creator becomes `manager`) | `400`, `401`, `403`(CSRF) |
| `GET` | `/api/workspaces/<workspace_id>` | Workspace member | `200` (includes `current_user_role`) | `401`, `403`, `404` |
| `PATCH` | `/api/workspaces/<workspace_id>` | Workspace manager | `200` | `400`, `401`, `403`, `404` |
| `DELETE` | `/api/workspaces/<workspace_id>` | Workspace manager | `200` | `401`, `403`, `404` |
| `GET` | `/api/workspaces/<workspace_id>/members` | Workspace member | `200` (paginated) | `401`, `403`, `404` |
| `POST` | `/api/workspaces/<workspace_id>/members` | Workspace manager | `201` | `400`, `401`, `403`, `404`, `409` |
| `PATCH` | `/api/workspaces/<workspace_id>/members/<user_id>` | Workspace manager | `200` | `400`(last mgr/bad role), `401`, `403`, `404` |
| `DELETE` | `/api/workspaces/<workspace_id>/members/<user_id>` | Workspace manager | `200` | `400`(last mgr), `401`, `403`, `404` |
| `GET` | `/api/workspaces/<workspace_id>/projects` | Workspace member | `200` (paginated; devs see assigned only) | `401`, `403`, `404` |
| `POST` | `/api/workspaces/<workspace_id>/projects` | Workspace manager | `201` (creator NOT auto-added to `project_members`) | `400`, `401`, `403`, `404` |
| `GET` | `/api/projects/<project_id>` | Manager or `ProjectMember` | `200` | `401`, `403`, `404` |
| `PATCH` | `/api/projects/<project_id>` | Workspace manager | `200` | `400`, `401`, `403`, `404` |
| `DELETE` | `/api/projects/<project_id>` | Workspace manager | `200` | `401`, `403`, `404` |
| `GET` | `/api/projects/<project_id>/members` | Manager or `ProjectMember` | `200` (paginated) | `401`, `403`, `404` |
| `POST` | `/api/projects/<project_id>/members` | Workspace manager | `201` | `400`(not WS member/bad id), `401`, `403`, `404`, `409` |
| `DELETE` | `/api/projects/<project_id>/members/<user_id>` | Workspace manager | `200` | `401`, `403`, `404` |

### Invariants (never break)
1. Authorization checks **only** `WorkspaceMember.role` (and `ProjectMember` for developer project access). Never read `User.role` for permissions.
2. Every workspace keeps at least one `WorkspaceMember` with `role == "manager"`.
3. Only active users already in `WorkspaceMember` can be added to `ProjectMember`.
4. Project creators are **not** auto-inserted into `ProjectMember`.
5. Removing a user from a workspace deletes all their `ProjectMember` rows inside that workspace.
6. Non-existent invite emails return `404` with `{"error": "No user found with that email address."}` (no user enumeration).
7. Every error response uses `{"error": "<message>"}`.

### Conventions
- Error format: `{"error": "..."}` (including global `404`, `405`, `429` handlers).
- Pagination: `{ items, page, per_page, total, pages }` via `?page=1&per_page=20` (clamped `1..100`).
- Validation: trimmed strings, `name` 2–120 chars, workspace description ≤500 chars, project description ≤1000 chars.
- Tests: in-memory SQLite per test via `TestingConfig` fixture; native Bearer helper `_register_and_headers`.

### Commands
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
$env:FLASK_APP = "run:app"
flask db upgrade       # applies af27769fc9bc
flask db current       # verify head
pytest -v              # run all backend tests
python run.py          # start dev server on :5000
```

### Gotchas for later steps
- ORM cascades intentionally omit `passive_deletes=True` so deletes cascade identically on SQLite (tests) and PostgreSQL while preserving DB-level `ondelete="CASCADE"` constraints.
- In Step 4 (`Task`), add a check in `DELETE /api/projects/<project_id>` to block deletion when tasks exist (or handle explicitly).
- Remember to pass `skipAuthRefresh` only on unauthenticated/auth routes on the frontend; `403` must NEVER trigger token refresh.
