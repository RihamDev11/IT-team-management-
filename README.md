# Orbit — Project Management Platform for Software Teams

Orbit is a final-year project that aims to provide software development teams with a centralized platform for organizing workspaces, managing projects, assigning tasks, coordinating sprints, and monitoring development activity.

The application is designed as a cross-platform solution supporting Web and Mobile through a single React Native codebase built with Expo.

The architecture consists of:
- **Frontend:** React Native, Expo, TypeScript, Expo Router, and React Native Web.
- **Backend:** Python, Flask, SQLAlchemy, and a REST API.
- **Database:** PostgreSQL.
- **Development environment:** Docker Compose, Git, and GitHub.

This document describes the current implementation, architectural decisions, existing functionality, project structure, setup instructions, and remaining development work. It is intended to help new contributors understand the project before modifying or extending it.

---

# 1. Monorepo Structure

Orbit is maintained as a monorepository containing the frontend, backend, documentation, and database configuration.

```text
.
├── backend/
│   ├── app/
│   │   ├── auth/
│   │   │   └── permissions.py
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── workspace.py
│   │   │   ├── project.py
│   │   │   └── ...
│   │   ├── routes/
│   │   │   ├── admin.py
│   │   │   ├── auth.py
│   │   │   ├── health.py
│   │   │   ├── projects.py
│   │   │   ├── workspaces.py
│   │   │   └── __init__.py
│   │   ├── utils/
│   │   └── extensions.py
│   ├── migrations/
│   ├── tests/
│   ├── run.py
│   ├── requirements.txt
│   └── .env.example
│
├── app/
│   ├── app/
│   │   ├── _layout.tsx
│   │   ├── index.tsx
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   ├── admin/
│   │   │   └── index.tsx
│   │   ├── projects/
│   │   │   ├── index.tsx
│   │   │   └── [projectId].tsx
│   │   └── workspaces/
│   │       ├── index.tsx
│   │       └── [workspaceId].tsx
│   │
│   ├── src/
│   │   ├── components/
│   │   │   └── layout/
│   │   │       ├── AppShell.tsx
│   │   │       ├── Sidebar.tsx
│   │   │       └── Topbar.tsx
│   │   ├── context/
│   │   ├── services/
│   │   │   ├── apiClient.ts
│   │   │   ├── projectsApi.ts
│   │   │   └── workspacesApi.ts
│   │   ├── config/
│   │   └── theme/
│   │       └── colors.ts
│   │
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
│
├── docs/
├── docker-compose.yml
├── .env.example
└── README.md
```

The structure above highlights the main implementation areas. Some folders contain additional files and models that are not listed individually.

## Frontend and Backend Separation

The frontend is responsible for:
- Rendering the application interface.
- Managing navigation.
- Maintaining client-side authentication and theme state.
- Collecting user input.
- Calling backend API endpoints.
- Displaying API responses and errors.

The backend is responsible for:
- Authentication and authorization.
- Validating incoming requests.
- Applying business rules.
- Managing database records.
- Enforcing role and resource permissions.
- Returning structured JSON responses.

**Important:** Frontend visibility is not a security boundary. All protected operations must be authorized by the Flask backend, even if the corresponding button or screen is hidden from unauthorized users.

---

# 2. Authentication and User Management

Authentication and role-based access control form the foundation of Orbit.

## 2.1 Authentication

The backend contains dedicated authentication routes and authentication-related functionality.

The existing authentication architecture includes:
- User registration.
- User login.
- Authenticated API requests.
- JWT-based authentication.
- Refresh-token support.
- Authentication cookie handling.
- CSRF protection for unsafe requests authenticated through cookies.
- Rejection of inactive accounts.

The frontend uses a shared API client to communicate with the Flask backend rather than implementing separate authentication logic in every screen.

Relevant frontend files:
- `app/app/login.tsx`
- `app/app/register.tsx`
- `app/app/_layout.tsx`
- `app/src/services/apiClient.ts`
- `app/src/context/AuthContext.tsx`

The root Expo Router layout initializes the application's authentication context and provides it to the application screens.

## 2.2 Global User Roles

Orbit uses three global roles:

| Role | Description |
|---|---|
| Admin | Responsible for administrative operations and user management. |
| Manager | Responsible for managing workspaces, projects, team members, and development work. |
| Developer | Responsible for working on assigned projects and tasks. |

These are global user roles, not roles that change depending on the workspace.

The `User` model contains the user's role.

Relevant backend file:

`backend/app/models/user.py`

The model defines the valid role values:

```python
VALID_ROLES = ("admin", "manager", "developer")
```

New registrations should receive the Developer role by default. Manager promotion and administrative privileges should not be available through public registration.

The intended administrative workflow is that only an authorized Admin can promote users to Manager.

## 2.3 Role-Based Navigation

The frontend uses role-specific navigation.

**Admin navigation**
- Administrative dashboard.
- User management.

**Manager navigation**
- Dashboard.
- Workspaces.
- Projects.
- All Tasks.
- Sprints.
- GitHub Activity.
- Members.

**Developer navigation**
- My Tasks.
- My Sprint.
- Notifications.

Sign-out must remain accessible regardless of the user's role.

Relevant frontend areas:
- `app/app/admin/index.tsx`
- `app/app/index.tsx`
- `app/src/components/layout/Sidebar.tsx`
- `app/src/components/layout/AppShell.tsx`
- `app/src/components/layout/Topbar.tsx`

## 2.4 Authorization Architecture

Orbit distinguishes between a user's global role and their membership in a particular workspace or project.

The following concepts must remain separate:

- `User.role`: Determines the user's global permissions.
- `WorkspaceMember`: Determines whether a user belongs to a workspace.
- `ProjectMember`: Determines whether a Developer has access to a particular project.

A user's membership in a workspace must not change their global role.

For example, adding a Developer to a workspace must not turn that Developer into a Manager.

Backend authorization logic is located in:

`backend/app/auth/permissions.py`

Existing permission helpers include:
- `get_workspace_membership`
- `is_manager`
- `require_project_access`
- `require_project_manager`
- `require_workspace_manager`
- `require_workspace_member`

When adding new endpoints, reuse the existing permission system instead of implementing independent role checks in each route.

Review the actual permission decorators before extending authorization logic, particularly where global roles and workspace membership are both involved.

---

# 3. Workspace Management

Workspace management provides the organizational layer for Orbit.

A workspace represents a collaborative environment in which Managers can organize projects and manage team membership.

## 3.1 Workspace Model

Relevant backend file:

`backend/app/models/workspace.py`

The workspace architecture contains:
- `Workspace`
- `WorkspaceMember`

The `WorkspaceMember` model associates users with workspaces.

Its relevant fields include:

| Field | Purpose |
|---|---|
| `id` | Primary key. |
| `workspace_id` | Associated workspace. |
| `user_id` | Associated user. |
| `role` | Legacy membership role retained for backward compatibility. |
| `created_at` | Membership creation timestamp. |

There is a uniqueness constraint on:

```text
(workspace_id, user_id)
```

This prevents the same user from being added to the same workspace more than once.

The legacy membership role should not replace `User.role` as the authoritative global authorization source.

## 3.2 Workspace Functionality

The frontend includes:
- Workspace listing.
- Workspace creation.
- Workspace details.
- Workspace membership information.
- Navigation between workspaces and projects.
- Workspace-related statistics and member information.

Relevant frontend files:

```text
app/app/workspaces/index.tsx
app/app/workspaces/[workspaceId].tsx
app/src/services/workspacesApi.ts
```

The workspace API service centralizes requests related to workspace information and membership.

## 3.3 Workspace Development Considerations

When extending workspace functionality:
- Check whether the current user belongs to the requested workspace.
- Check the user's global role before allowing management operations.
- Prevent duplicate workspace membership.
- Keep workspace membership separate from project membership.
- Do not allow workspace membership to silently modify global roles.

---

# 4. Project Management

Project management is one of the main implemented areas of Orbit.

Managers can organize projects inside workspaces, update project information, and manage project membership.

## 4.1 Project Model and Membership

Relevant backend model:

`backend/app/models/project.py`

The project architecture uses:
- `Project`
- `ProjectMember`

A project belongs to a workspace.

`ProjectMember` associates a user with a project.

This relationship is particularly important for Developers because it determines which projects they can access.

The project membership relationship should not be confused with workspace membership.

A user may belong to a workspace without necessarily being assigned to every project inside it.

## 4.2 Existing Project API

The project routes are implemented in:

`backend/app/routes/projects.py`

The following endpoints are present:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/workspaces/<workspace_id>/projects` | Retrieve projects belonging to a workspace. |
| POST | `/api/workspaces/<workspace_id>/projects` | Create a project in a workspace. |
| GET | `/api/projects/<project_id>` | Retrieve project details. |
| PATCH | `/api/projects/<project_id>` | Update project information. |
| DELETE | `/api/projects/<project_id>` | Delete a project. |
| GET | `/api/projects/<project_id>/members` | Retrieve project members. |
| POST | `/api/projects/<project_id>/members` | Add a member to a project. |
| DELETE | `/api/projects/<project_id>/members/<user_id>` | Remove a project member. |

The project endpoints use shared authorization helpers, including:
- `require_project_access`
- `require_project_manager`
- `require_workspace_manager`
- `require_workspace_member`

The current implementation distinguishes Manager access from Developer access.

Managers can manage projects within their authorized workspaces.

Developers are restricted to projects to which they have been assigned.

Administrators should not automatically receive access to every project merely because they have the Admin role. Administrative permissions and project membership permissions are separate concerns.

## 4.3 Adding Developers to Projects by Email

An important project-management feature has been implemented: Managers can add existing Developer accounts directly to projects using an email address.

Previously, adding a project member could depend on the user already being available through workspace membership.

The updated workflow allows a Manager to enter the Developer's email address directly in the Project Details screen.

The backend then performs the following operations:

1. Receives the email address.
2. Normalizes the email address.
3. Searches for an existing user account using a case-insensitive email comparison.
4. Checks that the account exists and is active.
5. Checks that the user's global role is `developer`.
6. Checks that the Developer is not already assigned to the project.
7. Checks whether the Developer already belongs to the associated workspace.
8. Creates the workspace membership if it does not exist.
9. Creates the project membership.
10. Commits the changes to the database.
11. Returns the created membership information.

The backend does not create new user accounts or send invitations as part of this workflow.

Only existing active Developer accounts can be assigned through this operation.

The backend uses the following models:

```python
WorkspaceMember(
    workspace_id=workspace_id,
    user_id=user.id,
    role="developer",
)

ProjectMember(
    project_id=project_id,
    user_id=user.id,
)
```

The `WorkspaceMember.role` value is retained for compatibility and must not be treated as the user's global role.

### API Request

```http
POST /api/projects/<project_id>/members
Content-Type: application/json
```

Example request:

```json
{
  "email": "developer@example.com"
}
```

The backend returns a successful creation response containing a message and the created member information.

### Frontend Implementation

Relevant files:

```text
app/app/projects/[projectId].tsx
app/src/services/projectsApi.ts
```

The frontend:
- Provides an email input.
- Validates that the input is not empty.
- Sends the email to the project-members API.
- Displays success or error feedback.
- Clears the input after a successful addition.
- Reloads the project membership list.
- Allows Managers to remove project members.

The API service exposes the operation through:

```typescript
addProjectMember(projectId, email)
```

This function normalizes the email address and sends a POST request to the backend.

### Important Future Improvements

The current membership workflow should be tested for transaction safety and concurrent duplicate assignments.

Future improvements should include:
- Explicit rollback handling when a database operation fails.
- Better handling of concurrent membership requests.
- Additional automated tests for duplicate assignments and invalid users.
- Verification that removing a project member does not unintentionally remove their workspace membership.

---

# 5. Frontend Architecture

Orbit uses React Native, Expo Router, TypeScript, and React Native Web.

The frontend is structured to separate screens, shared components, application state, API services, and theme configuration.

## 5.1 Navigation

Expo Router is used for file-based navigation.

Screens are organized inside:

```text
app/app/
```

The root layout is:

`app/app/_layout.tsx`

This file initializes the application's root navigation structure and shared providers.

Authentication and role-based navigation should be handled consistently rather than duplicated across individual screens.

## 5.2 Shared Layout Components

A reusable layout system has been introduced to establish a consistent application structure.

Location:

```text
app/src/components/layout/
```

### AppShell.tsx

Provides the shared application shell.

It is intended to organize the main application layout and provide a consistent structure across authenticated screens.

### Sidebar.tsx

Provides the application's primary navigation.

It supports role-specific navigation for Managers and Developers, with administrative navigation handled by the Admin experience.

The sidebar should remain consistent across screens and preserve access to sign-out.

### Topbar.tsx

Provides the shared top navigation area.

The visual design includes:
- Search.
- Notification access.
- Role-related controls.
- Profile information.

These shared components should be reused when developing new authenticated screens instead of recreating the same layout repeatedly.

## 5.3 API Services

API requests are centralized in:

```text
app/src/services/
```

Important files include:

| File | Responsibility |
|---|---|
| `apiClient.ts` | Shared HTTP/API communication. |
| `projectsApi.ts` | Project and project-member requests. |
| `workspacesApi.ts` | Workspace-related requests. |

For example, project operations are exposed through reusable service functions rather than placing raw fetch requests throughout the UI.

When adding a new backend endpoint:
1. Implement the Flask route.
2. Add the corresponding frontend API service function.
3. Define or update the TypeScript response types.
4. Connect the service to the appropriate screen.
5. Handle loading, errors, and success feedback.

## 5.4 Application State

The frontend uses React Context and React Hooks for shared state.

The main areas include:
- Authentication state.
- User information and global role.
- Theme preference.
- Screen-level loading and error states.

Relevant directory:

```text
app/src/context/
```

Avoid introducing duplicate global state when the required information is already available through an existing context.

---

# 6. UI Design System

Orbit has undergone a UI redesign to establish a consistent visual language across the application.

The primary design direction is based on a clean, modern project-management interface.

## 6.1 Visual Design

The interface uses:
- White surfaces and softly rounded cards.
- A light neutral background.
- Purple and lavender accents.
- Subtle shadows and borders.
- Compact navigation.
- Consistent spacing.
- Avatar groups and compact information panels.
- Responsive layouts for different screen sizes.

The visual design is intended to remain consistent across the Admin, Manager, and Developer experiences.

## 6.2 Typography

The application uses the Inter font family.

The fonts are loaded in:

`app/app/_layout.tsx`

The currently used font weights are:

| Font | Weight |
|---|---|
| `Inter_400Regular` | Regular |
| `Inter_500Medium` | Medium |
| `Inter_600SemiBold` | Semi-bold |
| `Inter_700Bold` | Bold |

Inter replaced the previous Lato typography.

When implementing new screens, use the existing Inter font family rather than introducing another font.

The goal is to maintain consistent heading sizes, supporting text, metric values, labels, and buttons across the application.

## 6.3 Theme System

Theme configuration is centralized in:

`app/src/theme/colors.ts`

The application supports light and dark color palettes.

The theme includes semantic colors for:
- Backgrounds.
- Surfaces.
- Secondary surfaces.
- Primary and accent colors.
- Main and secondary text.
- Muted text.
- Borders.
- Success states.
- Warning states.
- Error states.
- Shadows.

The light theme uses a pale neutral background and purple accents.

The dark theme uses dark neutral surfaces with brighter purple accents and appropriately adjusted text and status colors.

Theme state is managed through the existing theme context.

When implementing new UI elements:
- Use the theme context instead of hardcoding colors.
- Support both light and dark themes.
- Preserve text contrast.
- Keep cards, borders, and controls consistent with the existing design.

## 6.4 Dashboard and Screen Design

The dashboard and other application screens have been progressively updated to follow the same design system.

The current visual direction includes:
- Compact dashboard metrics.
- Purple feature sections.
- White information cards.
- Activity and progress visualizations.
- Clean task boards.
- Rounded containers.
- Consistent typography and spacing.

Some dashboard information and visualizations may still require verification against live backend data. A visually implemented metric should not automatically be assumed to be fully connected to a database-backed endpoint.

---

# 7. Tasks, Sprints, GitHub Activity, and Notifications

These are major areas of the overall Orbit product.

The application navigation and design provide dedicated entry points for these features.

However, contributors should distinguish between an existing frontend screen, a working API integration, and a fully implemented backend feature.

## 7.1 Tasks

The intended task-management functionality includes:
- Task creation and editing.
- Task assignment.
- Task descriptions.
- Due dates.
- Task status.
- Task comments.
- Project-related task organization.
- Kanban workflow.

The planned Kanban statuses are:

```text
To do
In progress
Done
```

The Manager should be able to manage project tasks, while Developers should be able to access and update their assigned work according to backend permissions.

**Continuation work:** Verify the task models, routes, API services, and frontend screens before extending this functionality. Do not assume every planned task operation is already connected to the backend.

## 7.2 Sprints

Sprint functionality is intended to support:
- Sprint names and goals.
- Start and end dates.
- Task assignment.
- Sprint progress.
- Developer sprint views.
- Manager sprint management.

The application has sprint-related navigation and progress-oriented UI.

**Continuation work:** Verify the actual sprint backend implementation and its database relationships before treating sprint progress as live data.

## 7.3 GitHub Activity

GitHub activity is intended to provide development visibility through:
- Repository activity.
- Commits.
- Pull requests.
- Dates and links.
- Project-related development information.

A GitHub Activity interface exists in the Manager navigation and dashboard design.

**Continuation work:** Verify GitHub App authentication, webhook handling, database persistence, and API integration before assuming that the activity interface is backed by live GitHub data.

## 7.4 Notifications

Developers have a dedicated Notifications navigation entry.

The notification feature is intended to communicate relevant project and development updates.

**Continuation work:** Verify the notification model, backend endpoints, delivery mechanism, and frontend integration before extending it.

---

# 8. Backend Architecture and API Conventions

The backend follows a Flask application architecture with separate models, routes, authentication helpers, utilities, and extensions.

Important locations:

```text
backend/app/
├── auth/
├── models/
├── routes/
├── utils/
└── extensions.py
```

## 8.1 Routes

Routes are separated by responsibility.

Existing route modules include:
- `admin.py`
- `auth.py`
- `health.py`
- `projects.py`
- `workspaces.py`

When adding endpoints:
- Keep routes inside the appropriate module.
- Use existing authentication and authorization decorators.
- Validate incoming data.
- Return consistent JSON responses.
- Use appropriate HTTP status codes.
- Avoid duplicating business logic.
- Commit related database operations safely.

## 8.2 Models

Database models are defined in:

`backend/app/models/`

The models represent the core entities of the application, including users, workspaces, workspace memberships, projects, and project memberships.

When adding a model or changing a database column:
1. Update the SQLAlchemy model.
2. Generate a database migration.
3. Review the generated migration.
4. Apply the migration.
5. Test the affected routes and relationships.

Do not modify an existing database schema manually without updating the corresponding migration history.

## 8.3 Pagination and Validation

The backend contains reusable utilities for pagination and validation.

Relevant files include:

```text
backend/app/utils/pagination.py
backend/app/utils/validation.py
```

Project routes already use reusable validation functions for project names and descriptions.

Continue using shared validation utilities instead of implementing inconsistent validation rules in individual endpoints.

---

# 9. Database and Migrations

Orbit uses PostgreSQL as its primary database.

Docker Compose is used to run the local PostgreSQL instance.

Flask-Migrate and Alembic manage database schema changes.

Database migrations are important because multiple developers may work with different local databases.

Whenever the database schema changes, migration files must be included in version control.

Common commands:

```powershell
$env:FLASK_APP = "run:app"

flask db current
flask db upgrade
flask db downgrade
```

Never assume that updating a SQLAlchemy model automatically updates an existing PostgreSQL database.

---

# 10. Installation and Setup (Windows PowerShell)

## Prerequisites

Install:
- Python 3.
- Node.js and npm.
- Docker Desktop.
- Git.
- Visual Studio Code.
- An Android emulator or Expo Go if testing on Android.

## 10.1 Clone the Repository

```powershell
git clone YOUR_GITHUB_REPOSITORY_URL
cd devmobile_project
```

## 10.2 Start PostgreSQL

From the repository root:

```powershell
Copy-Item .env.example .env
docker compose up -d
```

Check database status:

```powershell
docker compose ps
```

Stop the database:

```powershell
docker compose down
```

## 10.3 Set Up the Backend

```powershell
cd backend

py -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip

pip install -r requirements.txt

Copy-Item .env.example .env
```

Run database migrations:

```powershell
$env:FLASK_APP = "run:app"

flask db upgrade
```

Start Flask:

```powershell
python run.py
```

The API should be available at:

```text
http://localhost:5000
```

Health check:

```text
GET http://localhost:5000/api/health
```

## 10.4 Set Up the Frontend

Open a second PowerShell terminal:

```powershell
cd app

npm install

Copy-Item .env.example .env
```

Run the application on Web:

```powershell
npm run web
```

Run Expo for Mobile:

```powershell
npm start
```

To clear the Metro cache:

```powershell
npx expo start --clear
```

On a physical phone, set `EXPO_PUBLIC_API_URL` to your computer's LAN IP address rather than `localhost`.

Example:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.10:5000
```

Restart Expo after changing environment variables.

---

# 11. Testing and Quality Checks

Testing should be performed on both the frontend and backend.

## Backend

From `backend/` with the virtual environment active:

```powershell
pytest
```

## Frontend

From `app/`:

```powershell
npm test
```

Run TypeScript checks:

```powershell
npx tsc --noEmit
```

Before merging new functionality, verify:
- The frontend compiles.
- The backend starts successfully.
- Database migrations apply correctly.
- Protected routes enforce permissions.
- Existing functionality has not regressed.
- Both light and dark themes work.
- Web and Mobile layouts remain usable.

---

# 12. Current Development Status

The following table distinguishes the areas already implemented from areas that still require integration or verification.

| Area | Current status |
|---|---|
| Flask backend foundation | Implemented |
| PostgreSQL and migrations setup | Project infrastructure established |
| Authentication foundation | Implemented |
| JWT and CSRF-related authentication | Existing implementation |
| Global user roles | Implemented in user model |
| Admin user-management interface | Implemented; verify all administrative operations |
| Role-specific navigation | Implemented |
| Workspace models and membership | Implemented |
| Workspace frontend | Implemented; continue verifying API integration |
| Project models and membership | Implemented |
| Project CRUD API | Implemented |
| Project frontend | Implemented |
| Add Developers by email | Implemented in backend and frontend |
| Shared application layout | Introduced |
| Inter typography | Integrated |
| Light and dark themes | Implemented |
| Dashboard visual interface | Implemented progressively; verify live data sources |
| Task management | Requires implementation/integration verification |
| Sprint management | Requires implementation/integration verification |
| GitHub App integration | Requires implementation/integration verification |
| Notifications | Requires implementation/integration verification |
| AI task generation | Planned |
| AI sprint summaries | Planned |

This status describes the work documented during development. A contributor should inspect the current repository and run the application before assuming an item is production-ready.

---

# 13. Recommended Next Development Steps

The following order is recommended for continuing development.

### 1. Verify Authentication and Permissions
- Test registration and login.
- Test Admin, Manager, and Developer access.
- Verify inactive account handling.
- Verify that backend authorization cannot be bypassed through direct API requests.
- Review the relationship between `User.role`, `WorkspaceMember`, and `ProjectMember`.

### 2. Complete Workspace and Project Workflows
- Test workspace creation and membership.
- Test project creation, editing, and deletion.
- Test adding Developers by email.
- Test removing project members.
- Verify duplicate-membership handling.
- Verify project access for Managers and Developers.

### 3. Complete Task Management
- Review or implement the task database model.
- Implement task CRUD endpoints.
- Implement task assignment.
- Implement task status updates.
- Add task comments and due dates.
- Connect the Kanban board to real API data.

### 4. Complete Sprint Management
- Implement sprint models and relationships.
- Implement sprint API endpoints.
- Support assigning tasks to sprints.
- Calculate progress from actual task data.
- Connect Manager and Developer sprint views.

### 5. Complete GitHub Integration
- Configure GitHub App authentication.
- Connect repositories to projects.
- Retrieve commit and pull-request activity.
- Persist relevant events.
- Display actual repository activity in the application.

### 6. Complete Notifications
- Define notification data models.
- Implement notification endpoints.
- Connect notifications to relevant project events.
- Add read/unread functionality.
- Connect the Developer notification screen.

### 7. Complete Dashboard Data Integration
- Replace placeholder metrics with real API data.
- Calculate task distribution from actual tasks.
- Calculate sprint progress from assigned tasks.
- Display real GitHub activity.
- Ensure that dashboard information respects user permissions.

### 8. Implement AI Features
The planned AI features should be called exclusively from Flask:
- Task description generation.
- Sprint summary generation.

API keys must remain on the backend.

---

# 14. Development Guidelines for Contributors

To keep the codebase maintainable, follow these guidelines when contributing.

### Backend
- Use the existing Flask route structure.
- Reuse permission decorators.
- Keep global roles separate from workspace membership.
- Validate all incoming data.
- Use SQLAlchemy relationships consistently.
- Create migrations for schema changes.
- Handle database errors and roll back failed transactions.
- Never trust frontend role information for authorization.

### Frontend
- Use TypeScript.
- Reuse existing API service functions.
- Use the existing authentication context.
- Use the existing theme context.
- Follow the established Inter typography.
- Reuse `AppShell`, `Sidebar`, and `Topbar` where appropriate.
- Preserve role-specific navigation.
- Handle loading, empty, success, and error states.
- Preserve responsive behavior across Web and Mobile.

### Git Workflow

Use descriptive commits:

```powershell
git add .
git commit -m "Describe the implemented feature"
git push origin main
```

Before committing, inspect staged changes:

```powershell
git status
git diff --cached --check
```

Never commit `.env` files, credentials, private keys, or local database files.

---

# 15. Troubleshooting

## `psycopg` / `psycopg2` Driver Mismatch

The backend uses `psycopg` v3 (`psycopg[binary]`) and SQLAlchemy expects the `postgresql+psycopg://` scheme.

If you see:

```text
ModuleNotFoundError: No module named 'psycopg2'
```

- Update `DATABASE_URL` in `backend/.env` from `postgresql://...` to `postgresql+psycopg://...`.
- Ensure `backend/.venv` is active.
- Run `pip install -r requirements.txt`.

## `query-string` Version for `expo-router`

`query-string` is pinned to `7.1.3` in `app/package.json` for compatibility with Expo Router and CommonJS/Metro resolution in Expo SDK 52.

Do not upgrade it to v8+/v9+ without checking Expo Router compatibility.

If Metro reports errors involving `query-string`:

```powershell
cd app
npm install
npx expo start --clear
```

## Docker `.env` Missing

The root `.env` is separate from `backend/.env`.

From the repository root:

```powershell
Copy-Item .env.example .env
docker compose up -d
```

## CORS Errors or Offline API Status

- Confirm Flask is running at `http://localhost:5000/api/health`.
- Check `CORS_ORIGINS` in `backend/.env`.
- Include the exact frontend origin.
- For local HTTP development, use `COOKIE_SECURE=false` when appropriate for the configured cookie authentication.
- For a physical phone, replace `localhost` with your computer's LAN IP in `app/.env`.
- Restart Expo after changing environment variables.

## Running Commands from the Wrong Folder

| Location | Commands |
|---|---|
| Repository root | `docker compose up -d`, `docker compose ps`, `git ...` |
| `backend/` | Activate `.venv`, `flask db upgrade`, `python run.py`, `pytest` |
| `app/` | `npm install`, `npm run web`, `npm start`, `npm test`, `npx tsc --noEmit` |

---

# 16. Security Notes

- Never commit `.env` files. Only `.env.example` templates should be tracked.
- Keep JWT keys, GitHub App keys, database credentials, and AI API keys strictly on the backend.
- Never expose private backend secrets through frontend environment variables.
- Enforce role and permission checks in Flask, not only in the frontend.
- Validate and authorize requests before modifying protected resources.
- Prevent unauthorized access to workspaces and projects.
- Avoid exposing sensitive user information through API responses.
- Preserve CSRF protection for cookie-authenticated unsafe requests.

---

# 17. Project Summary

Orbit already has an established full-stack foundation with authentication, global user roles, workspace and project management, project membership, and a reusable frontend architecture.

Recent development has also focused on improving the interface through shared layout components, consistent Inter typography, responsive design, and light/dark theme support.

The most important architectural distinction for future contributors is the separation between:

- Global user roles (`Admin`, `Manager`, `Developer`).
- Workspace membership (`WorkspaceMember`).
- Project assignment (`ProjectMember`).

These relationships determine how users access and manage different parts of the application.

Future development should build on the existing architecture rather than introducing duplicate authentication, navigation, permission, or API systems.

**Orbit — Organize work. Collaborate. Build better projects.**
