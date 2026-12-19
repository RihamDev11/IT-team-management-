# DevFlow — Complete Project Guide

A plain-language walkthrough of the codebase as it exists **today**, written so you can continue building DevFlow on your own in VS Code.

> **Current status of the repo:**
> - **Backend (`/backend`)**: Steps 1–3 complete (health check, authentication, workspaces, members, projects, project members, and Alembic migrations).
> - **Frontend (`/app`)**: Steps 1–2 complete (home/health screen, login, register, auth context, and web/native token handling). Workspace/project screens and shared UI components (`src/components/`) are **not built yet**.
> - **Database**: PostgreSQL 16 via Docker Compose.
> - Features planned for later (tasks, Kanban, sprints, GitHub integration, dashboard, AI features, notifications, OpenAPI/Swagger) do **not** exist in the code yet.

---

## Quick Glossary (Plain-Language Terms)

- **Monorepo**: One Git repository holding multiple projects side by side (`/backend`, `/app`, `/docs`).
- **REST API**: A server interface where the app talks to Flask using standard HTTP verbs (`GET` read, `POST` create, `PATCH` partial update, `DELETE` remove) and JSON bodies.
- **ORM (SQLAlchemy)**: A tool that lets you work with database tables as Python classes instead of writing raw SQL.
- **Migration (Alembic / Flask-Migrate)**: A versioned Python script that safely updates (or rolls back) database tables as your models change.
- **JWT (JSON Web Token)**: A signed, tamper-evident string proving who is logged in. It contains claims like user ID (`sub`), session family (`fid`), and expiration (`exp`).
- **Access Token**: A short-lived JWT (~15 minutes) sent on API calls to prove identity.
- **Refresh Token**: A long-lived random secret (~7 days) used only to request a fresh access token when the old one expires.
- **Refresh Token Rotation**: Every time a refresh token is used, it is revoked and replaced with a brand-new one.
- **Reuse Detection**: If someone tries to use an already-revoked refresh token, the server assumes it was stolen and revokes the entire login session ("token family").
- **`HttpOnly` Cookie**: A browser cookie that JavaScript cannot read, protecting tokens from XSS (script injection) attacks.
- **CSRF (Cross-Site Request Forgery)**: An attack where a malicious website tricks a user's browser into sending cookies to your API. Prevented here with the double-submit cookie pattern (`csrf_token` cookie + `X-CSRF-Token` header).
- **`expo-secure-store`**: Encrypted key-value storage on iOS and Android (Keychain / Keystore) used instead of cookies on native phones.
- **CORS (Cross-Origin Resource Sharing)**: A browser security rule controlling which frontend URLs (e.g., `http://localhost:8081`) are allowed to call the Flask API (`http://localhost:5000`).
- **Rate Limiting**: Restricting how many times an IP address can hit an endpoint per minute (here, 5/min on login and register) to slow down brute-force attacks.
- **RBAC (Role-Based Access Control)**: Checking a user's role (`manager` vs `developer`) on the server before allowing an action.
- **Pagination**: Returning list results in pages (`page`, `per_page`, `total`, `pages`) instead of dumping every row at once.
- **Cascade Delete**: Automatically deleting child records (e.g., members and projects) when their parent (e.g., workspace) is deleted.
- **App Factory (`create_app`)**: A Python function that builds and returns a configured Flask app so tests and production can pass different settings.
- **Blueprint**: A Flask module grouping related routes together (e.g., `auth_bp`, `workspaces_bp`).

---

## 1. Big Picture

### What the project is
**DevFlow** is a cross-platform project management platform for software teams. One single React Native + TypeScript codebase (Expo SDK 52) runs both as a **web app** (via React Native Web) and a **mobile app** (iOS/Android). It talks to one **Flask REST API** backed by **PostgreSQL**.

### What works today

| Area | Available Today? | Details |
|---|---|---|
| API health check | Yes (backend + frontend) | `GET /api/health` and live Online/Offline status card on the Home screen. |
| Register / Login / Logout / Me | Yes (backend + frontend) | Works on both web (`HttpOnly` cookies + CSRF) and native (`Bearer` + `expo-secure-store`). |
| Refresh token rotation & reuse detection | Yes (backend + frontend client) | Automatic single retry on `401` in `apiClient.ts`; SHA-256 hashed storage in DB. |
| Rate limiting & prod secret check | Yes (backend) | 5 attempts/min/IP on login & register; refuses to boot in production with default secrets. |
| Workspaces, members, projects, project members | **Backend API only** | Full REST API with RBAC, validation, pagination, and cascade deletes. **Frontend screens are not built yet.** |

### What each role can and cannot do today (Backend API)

> Permissions are always checked per workspace using **`WorkspaceMember.role`**. A user can be a `manager` in one workspace and a `developer` in another.

- **Any signed-in user**:
  - Register, log in, refresh session, log out, read their own profile (`/api/auth/me`).
  - Create a new workspace (they automatically become that workspace's `manager`).
  - List the workspaces they belong to (each includes `current_user_role`).
- **Workspace Manager (`WorkspaceMember.role == "manager"`)**:
  - View, edit, and delete the workspace (deleting cascades to members, projects, and project members).
  - List members, invite an existing registered user by email (as `manager` or `developer`), change member roles, and remove members (except the **last manager**).
  - Create, edit, and delete any project in the workspace, and view **all** projects automatically (without needing a `project_members` row).
  - List, add (workspace members only), and remove explicit project members.
- **Workspace Developer (`WorkspaceMember.role == "developer"`)**:
  - View the workspace details and member list.
  - List and view **only** projects where they have a `project_members` row, and view members of those assigned projects.
  - **Cannot** edit/delete the workspace, invite/update/remove workspace members, create/edit/delete projects, or add/remove project members (Flask returns `403 Forbidden`).
- **Outsider (not in `workspace_members`)**:
  - **Cannot** access the workspace, its members, or any of its projects (`403 Forbidden`).

### Architecture diagram

```mermaid
flowchart LR
    subgraph Client["Frontend — /app (One Expo Codebase)"]
        UI["Expo Router Screens\nindex / login / register"]
        Ctx["AuthContext\n(session state)"]
        Api["apiClient.ts\n(headers, CSRF, 401 refresh)"]
        StoreW["tokenStorage.web.ts\n(reads csrf_token cookie;\nno JS-stored JWTs)"]
        StoreN["tokenStorage.native.ts\n(expo-secure-store)"]
    end

    subgraph Server["Backend — /backend (Flask REST API :5000)"]
        Factory["create_app()\nCORS, JSON errors, Limiter"]
        Routes["Blueprints\nhealth / auth / workspaces / projects"]
        Auth["auth/\nsecurity, cookies, decorators, permissions"]
        ORM["SQLAlchemy Models\n(6 tables)"]
    end

    subgraph DB["PostgreSQL 16 (Docker Compose :5432)"]
        PG[("devflow database\nvolume: postgres_data")]
    end

    UI --> Ctx --> Api
    Api -. "Web build" .-> StoreW
    Api -. "iOS / Android build" .-> StoreN
    Api -- "HTTP/JSON\nWeb: HttpOnly cookies + X-CSRF-Token\nNative: Authorization: Bearer" --> Factory
    Factory --> Routes --> Auth --> ORM
    ORM -- "SQL via psycopg[binary]\npostgresql+psycopg://" --> PG
```

---

## 2. Folder Map

Generated and local folders (`node_modules/`, `.venv/`, `.expo/`, `__pycache__/`, `.pytest_cache/`, `.git/`, real `.env` files) are omitted from the tree and ignored by Git.

```text
devmobile_project/
├── AGENTS.md                         # Project scope, stack, security, workflow, and docs rules
├── README.md                         # Quickstart (Windows PowerShell) and Troubleshooting guide
├── docker-compose.yml                # Runs PostgreSQL 16 only (named volume postgres_data)
├── .env.example                      # Template for Docker Compose Postgres credentials
├── .gitignore                        # Keeps .env, .venv, node_modules, etc. out of Git
│
├── backend/                          # Python 3.12 + Flask REST API
│   ├── .env.example                  # Template for Flask, DB URL, JWT, cookie, rate-limit, future keys
│   ├── requirements.txt              # Pinned Python packages (Flask, SQLAlchemy, psycopg[binary], etc.)
│   ├── pytest.ini                    # Sets pythonpath = . and testpaths = tests
│   ├── run.py                        # Local dev entry point (creates app and runs on PORT, default 5000)
│   ├── app/
│   │   ├── __init__.py               # App factory create_app(): config, extensions, CORS, errors, blueprints
│   │   ├── config.py                 # Loads .env, defines Config / TestingConfig, validates prod secrets
│   │   ├── extensions.py             # Shared db (SQLAlchemy), migrate (Flask-Migrate), limiter instances
│   │   ├── auth/
│   │   │   ├── __init__.py           # Package marker
│   │   │   ├── security.py           # Email normalization, password rules/hashing, JWT & refresh hashing
│   │   │   ├── cookies.py            # Web mode detection, set/clear cookies, CSRF verification
│   │   │   ├── decorators.py         # @auth_required and extract_access_token()
│   │   │   └── permissions.py        # Workspace/project RBAC decorators (uses WorkspaceMember.role only)
│   │   ├── models/
│   │   │   ├── __init__.py           # Imports all 6 models so Alembic discovers them automatically
│   │   │   ├── user.py               # User table (legacy/default role field NOT used for authz)
│   │   │   ├── refresh_token.py      # RefreshToken table (SHA-256 hash, family_id, rotation links)
│   │   │   ├── workspace.py          # Workspace and WorkspaceMember tables
│   │   │   └── project.py            # Project and ProjectMember tables
│   │   ├── routes/
│   │   │   ├── __init__.py           # Package marker
│   │   │   ├── health.py             # GET /api/health
│   │   │   ├── auth.py               # /api/auth/register, login, refresh, logout, me
│   │   │   ├── workspaces.py         # /api/workspaces CRUD and workspace member routes
│   │   │   └── projects.py           # /api/workspaces/<id>/projects and /api/projects/<id> + members
│   │   └── utils/
│   │       ├── __init__.py           # Package marker
│   │       ├── pagination.py         # get_pagination_params() and paginate_query()
│   │       └── validation.py         # validate_name() and validate_description()
│   ├── migrations/                   # Alembic / Flask-Migrate environment
│   │   ├── alembic.ini               # Alembic configuration
│   │   ├── env.py                    # Migration runner wired to Flask-SQLAlchemy metadata
│   │   ├── script.py.mako            # Template used when generating new migrations
│   │   └── versions/
│   │       ├── 10f9d310c56c_add_users_and_refresh_tokens_tables.py
│   │       └── af27769fc9bc_add_workspaces_workspace_members_.py
│   └── tests/
│       ├── conftest.py               # Shared pytest fixtures (fresh in-memory SQLite DB per test)
│       ├── test_health.py            # Health endpoint and CORS credential headers tests
│       ├── test_auth.py              # Prod secrets, validation, native/web flows, CSRF, rotation, 429
│       └── test_workspaces.py        # CRUD, RBAC, User.role ignored, visibility, cascades, pagination
│
├── app/                              # Single Expo codebase (Web + iOS + Android)
│   ├── .env.example                  # Template for EXPO_PUBLIC_API_URL (public, never put secrets here)
│   ├── app.json                      # Expo config (Metro web bundler, expo-router plugin, typedRoutes)
│   ├── package.json                  # Dependencies (query-string pinned to 7.1.3) and npm scripts
│   ├── package-lock.json             # Locked dependency tree
│   ├── tsconfig.json                 # Strict TypeScript config with @/* -> ./src/* alias
│   ├── jest.config.js                # jest-expo preset and @/* moduleNameMapper
│   ├── jest.setup.ts                 # Shared Jest setup hook (currently comments only)
│   ├── app/                          # Expo Router file-based screens (URL = file path)
│   │   ├── _layout.tsx               # Root Stack layout wrapped in <AuthProvider>
│   │   ├── index.tsx                 # "/" Home screen (session card + Sign in/out + API health card)
│   │   ├── login.tsx                 # "/login" Login form
│   │   └── register.tsx              # "/register" Registration form
│   ├── src/                          # Shared logic (components/ does not exist yet)
│   │   ├── config/
│   │   │   └── env.ts                # Reads EXPO_PUBLIC_API_URL (defaults to http://localhost:5000)
│   │   ├── context/
│   │   │   └── AuthContext.tsx       # React context holding user, isLoading, login/register/logout
│   │   └── services/
│   │       ├── api.ts                # fetchHealth() helper for GET /api/health
│   │       ├── apiClient.ts          # Shared fetch wrapper: headers, cookies, CSRF, 401 refresh retry
│   │       ├── authApi.ts            # Typed registerApi, loginApi, logoutApi, fetchMeApi
│   │       └── storage/
│   │           ├── types.ts          # Shared TokenStorage interface and ClientPlatform type
│   │           ├── tokenStorage.ts   # TypeScript default fallback (re-exports native)
│   │           ├── tokenStorage.native.ts  # Uses expo-secure-store (iOS/Android)
│   │           └── tokenStorage.web.ts     # Cookie-only mode + reads csrf_token from document.cookie
│   └── __tests__/
│       ├── apiClient.test.ts         # Native Bearer + 401 retry, Web cookies + CSRF, failed refresh
│       ├── AuthScreens.test.tsx      # Login/Register validation, error display, redirect on success
│       └── HomeScreen.test.tsx       # Signed-out/signed-in UI, Sign out, online/offline health check
│
└── docs/
    ├── README.md                     # Docs overview and link to step summaries
    ├── PROJECT-GUIDE.md              # This file
    └── steps/
        └── step-03-summary.md        # Two-layer summary for Step 3 Parts A & B
```

---

## 3. Backend Explained

### How the Flask app starts
1. **`backend/run.py`** calls `create_app()` from `app/__init__.py` and starts the dev server on `0.0.0.0:$PORT` (default `5000`).
2. **`backend/app/config.py`** runs `load_dotenv()` at the top of the file **before** the `Config` class attributes read `os.getenv(...)`. (Existing shell env vars take precedence.)
   - `IS_PRODUCTION` is `True` when `FLASK_ENV`, `APP_ENV`, or `ENV` equals `production`.
   - `DATABASE_URL` uses the **`postgresql+psycopg://`** driver prefix (`psycopg[binary]==3.3.10`, not `psycopg2`).
   - `JWT_ACCESS_TOKEN_EXPIRES` defaults to 15 minutes; `JWT_REFRESH_TOKEN_EXPIRES` defaults to 7 days.
   - `COOKIE_SECURE` defaults to `True` in production and `False` in local HTTP development.
   - `RATELIMIT_STORAGE_URI` defaults to `memory://` (fine for local dev; use Redis in production).
   - `API_VERSION` is currently `"0.3.0"`.
3. **`create_app(config_object=None)`** in `backend/app/__init__.py`:
   - Loads `config_object` (defaults to `Config`; tests pass `TestingConfig`).
   - Calls `validate_production_secrets(app.config)`: if `IS_PRODUCTION` is `True` and `SECRET_KEY` or `JWT_SECRET_KEY` is missing or matches a placeholder/default string, it raises a `RuntimeError` and **refuses to start**.
   - Initializes shared extensions from `backend/app/extensions.py`: `db`, `migrate`, and `limiter` (keyed by client IP via `get_remote_address`).
   - Imports `from app import models` inside `app.app_context()` so SQLAlchemy/Alembic sees all 6 tables. (Never write `import app.models` inside `create_app`, because it shadows the local Flask `app` variable!)
   - Configures **CORS** on `/api/*` with `supports_credentials=True` and allowed headers `Content-Type`, `Authorization`, `X-Client-Platform`, `X-CSRF-Token` for the origins listed in `CORS_ORIGINS`.
   - Registers JSON error handlers for `404`, `405`, and `429` so the API returns `{"error": "..."}` instead of HTML.
   - Registers 4 blueprints: `health_bp`, `auth_bp`, `workspaces_bp`, `projects_bp`.

### Database models

All timestamp columns use `DateTime(timezone=True)` stored in UTC. Every model uses `to_dict()` to return safe JSON (for example, `password_hash` is never returned).

| Table (`Model`) | Columns | Relationships, Constraints & Cascades |
|---|---|---|
| `users` (`User`) | `id` (PK), `email` (String 255, unique, indexed, NN), `full_name` (String 120, NN), `password_hash` (String 255, NN), `role` (String 32, default `'developer'`, NN — **legacy/default only, never used for authz**), `is_active` (Bool, default `true`, NN), `created_at` (TZ DateTime, NN) | Has many `refresh_tokens` (`cascade="all, delete-orphan"`). |
| `refresh_tokens` (`RefreshToken`) | `id` (PK), `user_id` (FK `users.id` ON DELETE CASCADE, indexed, NN), `token_hash` (String 64, unique, indexed, NN — SHA-256 hex digest), `family_id` (String 36 UUID, indexed, NN), `expires_at` (TZ DateTime, NN), `revoked` (Bool, default `false`, NN), `revoked_at` (TZ DateTime, nullable), `replaced_by_id` (FK `refresh_tokens.id` ON DELETE SET NULL, nullable), `created_at` (TZ DateTime, NN) | Belongs to `user`. `is_expired()` normalizes naive datetimes from SQLite to UTC before comparing. |
| `workspaces` (`Workspace`) | `id` (PK), `name` (String 120, NN), `description` (String 500, nullable), `created_by_id` (FK `users.id` ON DELETE SET NULL, indexed, nullable), `created_at` (TZ DateTime, NN) | Has many `members` and `projects` (`cascade="all, delete-orphan"`). |
| `workspace_members` (`WorkspaceMember`) | `id` (PK), `workspace_id` (FK `workspaces.id` ON DELETE CASCADE, indexed, NN), `user_id` (FK `users.id` ON DELETE CASCADE, indexed, NN), `role` (String 32, default `'developer'`, NN — `'manager'` or `'developer'`), `created_at` (TZ DateTime, NN) | Unique constraint `uq_workspace_member(workspace_id, user_id)`. **`role` here is the sole source of permissions.** |
| `projects` (`Project`) | `id` (PK), `workspace_id` (FK `workspaces.id` ON DELETE CASCADE, indexed, NN), `name` (String 120, NN), `description` (String 1000, nullable), `created_by_id` (FK `users.id` ON DELETE SET NULL, indexed, nullable), `created_at` (TZ DateTime, NN) | Belongs to `workspace`. Has many `members` (`cascade="all, delete-orphan"`). *(TODO in Step 4: block delete when tasks exist.)* |
| `project_members` (`ProjectMember`) | `id` (PK), `project_id` (FK `projects.id` ON DELETE CASCADE, indexed, NN), `user_id` (FK `users.id` ON DELETE CASCADE, indexed, NN), `created_at` (TZ DateTime, NN) | Unique constraint `uq_project_member(project_id, user_id)`. Only explicitly assigned users live here (managers are NOT auto-added). |

> **Why `passive_deletes=True` is omitted on ORM relationships:** DB-level `ondelete="CASCADE"` handles raw SQL deletes on PostgreSQL, while letting SQLAlchemy cascade ORM deletes keeps behavior identical in SQLite tests (where SQLite ignores FK cascades unless enabled per connection).

### All API endpoints

| Method | Path | Required Role / Auth | What it does | Success | Main Error Codes |
|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | Returns `{ status, service, version }` | `200` | — |
| `POST` | `/api/auth/register` | Public (5/min/IP) | Creates user (`role="developer"`, normalized email, hashed password) and starts session | `201` | `400`, `409`, `429` |
| `POST` | `/api/auth/login` | Public (5/min/IP) | Verifies email/password/active flag; returns generic error on any failure | `200` | `401`, `429` |
| `POST` | `/api/auth/refresh` | Valid refresh token (+ CSRF on web) | Rotates refresh token; revokes whole family if a revoked token is reused | `200` | `401`, `403` (CSRF) |
| `POST` | `/api/auth/logout` | Optional token (+ CSRF if cookie) | Revokes refresh token family in DB and clears cookies in web mode | `200` | `403` (CSRF) |
| `GET` | `/api/auth/me` | Authenticated | Returns current user's safe profile | `200` | `401` |
| `GET` | `/api/workspaces` | Authenticated | Paginated list of caller's workspaces, each with `current_user_role` | `200` | `401` |
| `POST` | `/api/workspaces` | Authenticated | Creates workspace and adds caller as `manager` | `201` | `400`, `401`, `403` (CSRF) |
| `GET` | `/api/workspaces/<workspace_id>` | Workspace member | Returns workspace details + `current_user_role` | `200` | `401`, `403`, `404` |
| `PATCH` | `/api/workspaces/<workspace_id>` | Workspace manager | Updates workspace `name` and/or `description` | `200` | `400`, `401`, `403`, `404` |
| `DELETE` | `/api/workspaces/<workspace_id>` | Workspace manager | Deletes workspace (cascades members & projects) | `200` | `401`, `403`, `404` |
| `GET` | `/api/workspaces/<workspace_id>/members` | Workspace member | Paginated list of workspace members | `200` | `401`, `403`, `404` |
| `POST` | `/api/workspaces/<workspace_id>/members` | Workspace manager | Invites an active existing user by email (`role` defaults to `'developer'`) | `201` | `400`, `401`, `403`, `404`, `409` |
| `PATCH` | `/api/workspaces/<workspace_id>/members/<user_id>` | Workspace manager | Changes member role; blocks demoting the last manager | `200` | `400`, `401`, `403`, `404` |
| `DELETE` | `/api/workspaces/<workspace_id>/members/<user_id>` | Workspace manager | Removes member and deletes their `ProjectMember` rows in that workspace; blocks removing last manager | `200` | `400`, `401`, `403`, `404` |
| `GET` | `/api/workspaces/<workspace_id>/projects` | Workspace member | Paginated projects: managers see **all**; developers see **assigned only** | `200` | `401`, `403`, `404` |
| `POST` | `/api/workspaces/<workspace_id>/projects` | Workspace manager | Creates project (creator is **not** auto-added to `project_members`) | `201` | `400`, `401`, `403`, `404` |
| `GET` | `/api/projects/<project_id>` | Manager or `ProjectMember` | Returns project details | `200` | `401`, `403`, `404` |
| `PATCH` | `/api/projects/<project_id>` | Workspace manager | Updates project `name` and/or `description` | `200` | `400`, `401`, `403`, `404` |
| `DELETE` | `/api/projects/<project_id>` | Workspace manager | Deletes project (cascades `project_members`; Step 4 TODO for tasks) | `200` | `401`, `403`, `404` |
| `GET` | `/api/projects/<project_id>/members` | Manager or `ProjectMember` | Paginated list of explicit project assignments | `200` | `401`, `403`, `404` |
| `POST` | `/api/projects/<project_id>/members` | Workspace manager | Assigns a `user_id` who must already be a `WorkspaceMember` | `201` | `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/projects/<project_id>/members/<user_id>` | Workspace manager | Removes user's project assignment | `200` | `401`, `403`, `404` |

> **Note on CSRF errors:** On web cookie mode, any state-changing request (`POST`, `PUT`, `PATCH`, `DELETE`) without a matching `X-CSRF-Token` header returns `403` (`"Invalid or missing CSRF token."`).

### How authentication works step by step

1. **Register (`POST /api/auth/register`)**
   - Trims and lowercases email (`normalize_email`), checks basic format (`is_valid_email`).
   - Validates `full_name` is non-empty and password is **at least 8 characters**.
   - Returns `409` if email already exists.
   - Hashes password with Werkzeug (`generate_password_hash`), saves `User(role="developer", is_active=True)`.
   - Calls `_issue_session_tokens(user)` to create a session (`family_id` UUID), stores the **SHA-256 hash** of a random refresh token in `refresh_tokens`, signs an HS256 access JWT (`sub`, `role`, `fid`, `type: "access"`, `iat`, `exp`), and returns the platform-appropriate response (see Web vs Native below).

2. **Login (`POST /api/auth/login`)**
   - Normalizes email, checks password (`check_password_hash`), and verifies `user.is_active`.
   - On **any** failure (unknown email, wrong password, or inactive account), returns the **exact same** `401` message: `"Invalid email or password."` so attackers cannot guess which emails are registered.
   - On success, issues a brand-new `family_id`, hashed refresh token, and access JWT.

3. **Access & Refresh Tokens, Rotation, and Reuse Detection (`POST /api/auth/refresh`)**
   - The client sends the refresh token (from JSON body on native, or from the `HttpOnly` cookie on web).
   - Flask hashes the incoming token with SHA-256 and looks it up in `refresh_tokens`.
   - If **not found** → `401` (clears cookies on web).
   - If **`revoked` is already `True`** → **Reuse detected!** Flask revokes every token sharing that `family_id`, clears cookies on web, and returns `401` (`"Refresh token reuse detected. Please log in again."`).
   - If **expired** or the user is missing/inactive → marks revoked (or revokes family) and returns `401`.
   - If **valid** → inserts a new `RefreshToken` in the **same `family_id`**, marks the old record `revoked=True` with `replaced_by_id = new.id`, commits, and returns a new access token + new refresh token (+ a rotated `csrf_token` cookie on web).

4. **Web cookies + CSRF vs Native Bearer tokens**
   - The client sends `X-Client-Platform: web` or `X-Client-Platform: native`.
   - **Web mode (`X-Client-Platform: web`)**:
     - JSON body does **not** include tokens (`{ user, auth_mode: "cookie" }`).
     - Response sets 3 cookies (all `SameSite=Lax`, `Secure=COOKIE_SECURE`):
       - `access_token`: `HttpOnly=True`, `path="/api"`, max age = 15m.
       - `refresh_token`: `HttpOnly=True`, **`path="/api/auth/refresh"`** (browser only sends it to the refresh endpoint, never to normal API routes), max age = 7d.
       - `csrf_token`: `HttpOnly=False` (JS reads it to echo in `X-CSRF-Token` on `POST`/`PUT`/`PATCH`/`DELETE`), `path="/"`, max age = 7d.
     - Server compares `csrf_token` cookie and `X-CSRF-Token` header with constant-time `hmac.compare_digest`.
   - **Native mode (`X-Client-Platform: native` or header omitted)**:
     - JSON body returns `{ user, auth_mode: "bearer", access_token, refresh_token, token_type: "Bearer" }`.
     - Protected calls pass `Authorization: Bearer <access_token>`. No CSRF header is required because Bearer tokens are not auto-attached by browsers.

5. **Logout (`POST /api/auth/logout`)**
   - In web mode, because the `refresh_token` cookie is scoped to `/api/auth/refresh`, the browser does not send it to `/api/auth/logout`. Instead, Flask reads the `fid` (`family_id`) claim from the access token and revokes every refresh token in that family.
   - In native mode, Flask reads `refresh_token` from the JSON body (and/or `fid` from the access token) and revokes that family in the DB.
   - On web, Flask also clears all three cookies (`max_age=0`, `expires=0`) using the **exact same paths** they were set with. (If cookie-authenticated, CSRF is verified first to prevent forced cross-site logout.)

6. **Rate limiting**
   - `Flask-Limiter` limits `POST /api/auth/register` and `POST /api/auth/login` to **`5 per minute`** per IP. Excess requests get `429` JSON.
   - Disabled in `TestingConfig` by default so normal tests don't flake; `test_rate_limit_on_login_and_register` explicitly turns it on to verify `429`.

### How permissions work

- **`@auth_required`** (`app/auth/decorators.py`):
  1. Extracts JWT from `Authorization: Bearer ...` (checked first) or `access_token` cookie.
  2. If `source == "cookie"` and HTTP method is `POST`/`PUT`/`PATCH`/`DELETE`, verifies CSRF token (`403` on failure).
  3. Decodes HS256 JWT (`type` must be `"access"`), loads `User` from DB, verifies `user.is_active`.
  4. Stores `g.current_user`, `g.token_family_id`, and `g.auth_source`.
- **Workspace/project decorators** (`app/auth/permissions.py`):
  - `@require_workspace_member`: runs `@auth_required`, checks workspace exists (`404`), checks `WorkspaceMember` exists (`403`), sets `g.workspace` and `g.workspace_membership`.
  - `@require_workspace_manager`: wraps `@require_workspace_member`, checks **`g.workspace_membership.role == "manager"`** (`403` otherwise).
  - `@require_project_access`: checks project exists (`404`), checks caller is a `WorkspaceMember` (`403`), then allows access if caller is a workspace manager **or** has a `ProjectMember` row (`403` otherwise).
  - `@require_project_manager`: wraps `@require_project_access`, checks `g.workspace_membership.role == "manager"` (`403` otherwise).
- **Why `User.role` is never used**: A user can have different roles in different teams. `User.role` is kept only as a legacy/default account field and is explicitly ignored by every permission check (covered by `test_cross_workspace_isolation_and_user_role_ignored`).

### Conventions: validation, pagination, errors

- **Error format**: Always JSON `{"error": "Human-readable message."}`.
- **Validation** (`app/utils/validation.py`): Strings are trimmed. `name` must be 2–120 chars; workspace `description` ≤ 500 chars; project `description` ≤ 1000 chars. Emails are lowercased/trimmed. Unknown invite email returns `404` (`"No user found with that email address."`).
- **Pagination** (`app/utils/pagination.py`): Query params `?page=1&per_page=20` (`page >= 1`, `per_page` clamped `1..100`). Invalid values fall back to defaults. Response shape:
  ```json
  { "items": [...], "page": 1, "per_page": 20, "total": 42, "pages": 3 }
  ```

### How Alembic migrations work

Migrations live in `backend/migrations/versions/` and currently form the chain:
`10f9d310c56c` (users + refresh_tokens) → `af27769fc9bc` (workspaces + workspace_members + projects + project_members).

Run these in **Windows PowerShell** from `backend/` with `.venv` active and Docker PostgreSQL running:

```powershell
.\.venv\Scripts\Activate.ps1
$env:FLASK_APP = "run:app"

# Check which revision your DB is on
flask db current

# Apply all pending migrations
flask db upgrade

# After changing SQLAlchemy models, generate a new migration
flask db migrate -m "Short description of schema change"

# Roll back one migration (or pass a revision id)
flask db downgrade
```

> **Always inspect new migration files** before applying them! If a migration was generated against SQLite instead of PostgreSQL, boolean defaults can show up as `sa.text('1')`/`sa.text('0')` — change them to `sa.true()`/`sa.false()` so PostgreSQL accepts them.

---

## 4. Frontend Explained

### How the Expo app is organized
- **Expo Router** (`app/app/`): File-based routing — each file becomes a URL/screen (e.g., `app/login.tsx` → `/login`). `_layout.tsx` wraps every screen.
- **Shared logic** (`app/src/`):
  - `config/env.ts` — reads `EXPO_PUBLIC_API_URL` (never put secrets in `EXPO_PUBLIC_*`, they are bundled into the app).
  - `context/AuthContext.tsx` — global signed-in user state.
  - `services/` — API helpers (`api.ts`, `apiClient.ts`, `authApi.ts`) and platform-specific storage (`storage/`).
  - `src/components/` does **not** exist yet (planned for Step 3 Part C).
- **TypeScript alias**: `@/*` maps to `./src/*` (configured in both `tsconfig.json` and `jest.config.js`).
- **`query-string` pinned to `7.1.3`**: Exact version in `app/package.json` for `expo-router` / Metro compatibility in Expo SDK 52. Do not upgrade it to v8+/v9+.

### How `apiClient.ts` works
`apiRequest<T>(path, options)` in `app/src/services/apiClient.ts` is the single HTTP gateway for authenticated calls:
1. **Headers**: Always sends `Accept: application/json` and `X-Client-Platform: web | native`.
   - On **native**: reads access token from `tokenStorage.getAccessToken()` and sets `Authorization: Bearer <token>`, with `credentials: 'omit'`.
   - On **web**: sets `credentials: 'include'` (so browser sends `HttpOnly` cookies). On unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`), reads `csrf_token` cookie and sets `X-CSRF-Token`.
2. **Automatic refresh on `401`**:
   - If a call returns `401` and `skipAuthRefresh` is **not** `true`, it calls `performRefresh()` (`POST /api/auth/refresh`).
   - Uses a shared `inFlightRefresh` promise so if multiple requests get `401` at the same moment, only **one** refresh call is sent (crucial because refresh tokens rotate!).
   - On native, stores the new `access_token` and `refresh_token` in `expo-secure-store`. If refresh fails, clears stored tokens.
   - If refresh succeeds, rebuilds headers (picking up the new token/CSRF) and retries the original request **once**.
   - Auth endpoints (`login`, `register`, `logout`) pass `skipAuthRefresh: true` so a wrong password never triggers a refresh loop.
3. **Errors**: Throws `ApiError(status, message)` reading `data.error` from the JSON response.

*(Note: `src/services/api.ts` still holds the simple `fetchHealth()` helper for `GET /api/health` from Step 1.)*

### How `AuthContext` and routes work
- `AuthProvider` (in `app/src/context/AuthContext.tsx`) wraps the whole app inside `app/app/_layout.tsx`.
- On mount, it calls `fetchMeApi()` (`GET /api/auth/me`) to check if a valid session already exists (either cookies on web or stored tokens on native). While checking, `isLoading` is `true`.
- Exposes `{ user, isLoading, login, register, logout, refreshUser }` via the `useAuth()` hook.
- `logout()` calls `/api/auth/logout` and clears `user` (and native tokens) in a `finally` block even if the network fails.
- **Protected routes today**: There is **no** global route-guard or redirect component yet — only `/`, `/login`, and `/register` exist. When you add workspace/project screens next (Step 3 Part C), check `isLoading` and `user` from `useAuth()` to redirect signed-out visitors to `/login`, and show a friendly "You don't have access" view on `403` responses (remember: Flask still enforces all real permissions!).

### How platform-specific files work (`.web.ts` / `.native.ts`)
Metro (Expo's bundler) automatically picks the file matching the target platform when you import `./tokenStorage`:

| File | Picked on | What it does |
|---|---|---|
| `tokenStorage.web.ts` | Web browser | Never touches `localStorage`/`sessionStorage` or `expo-secure-store`. Token methods are no-ops (Flask manages `HttpOnly` cookies). `getCsrfToken()` parses `csrf_token` from `document.cookie`. |
| `tokenStorage.native.ts` | iOS / Android | Stores and deletes access/refresh tokens in `expo-secure-store`. `getCsrfToken()` returns `null`. |
| `tokenStorage.ts` | TypeScript compiler fallback | Re-exports `tokenStorage` from `.native.ts` and shared types so `tsc --noEmit` is happy. |
| `types.ts` | Shared | Defines the `TokenStorage` interface and `ClientPlatform = 'web' | 'native'` so both implementations stay strictly in sync. |

### Every screen that exists today

All screens use React Native core components and `useWindowDimensions()` so layouts adapt cleanly between desktop browsers and phones.

- **`app/app/_layout.tsx`** — Root layout. Wraps the Expo Router `<Stack>` (header hidden, background `#F8FAFC`) in `<AuthProvider>` with a dark status bar.
- **`app/app/index.tsx` (`/`)** — Home screen:
  - Shows DevFlow branding and `"Step 2 · Authentication"` badge.
  - **Session card**: shows a spinner while `authLoading` is `true`; shows `full_name`, `email`, `role` badge, and a **Sign out** button when signed in; shows **Sign in** and **Create account** buttons linking to `/login` and `/register` when signed out.
  - **Backend API Status card**: calls `fetchHealth()` on mount, displays `Online` (`devflow-api v0.3.0 (ok)`) or `Offline` with a **Recheck API** button.
  - **Upcoming Modules grid**: static list of planned features (2 columns on wide screens `>= 768px`, 1 column on phones).
- **`app/app/login.tsx` (`/login`)** — Responsive login card:
  - Email and password inputs, client-side non-empty check, calls `login()`, shows server error banner on failure (e.g., generic invalid credentials or `429`), redirects to `/` with `router.replace('/')` on success, links to `/register`.
- **`app/app/register.tsx` (`/register`)** — Responsive registration card:
  - Full name, email, and password inputs. Mirrors the backend's 8-character minimum password check client-side, calls `register()`, shows server error banner (e.g., duplicate email `409` or `429`), redirects to `/` on success, links to `/login`.

---

## Common Commands (Quick Reference — Windows PowerShell)

```powershell
# Repo root — PostgreSQL database
docker compose up -d
docker compose ps

# backend/ — API, migrations, tests (with .venv active)
.\.venv\Scripts\Activate.ps1
$env:FLASK_APP = "run:app"
flask db upgrade
flask db current
pytest -v
python run.py

# app/ — Expo Web, Mobile, tests, typecheck
npm run web
npm start
npm test -- --ci
npm run typecheck
```

For full fresh-clone setup and troubleshooting (`psycopg` driver errors, `query-string`, missing `.env`, CORS, physical phone LAN IP), see [README.md](../README.md).
