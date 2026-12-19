# Project Rules & Context — DevFlow

This file defines the context, architecture, constraints, and workflow rules for **DevFlow**, a final-year project: a cross-platform project management platform for software teams. Follow these rules on every task.

## Product Scope
- Workspaces, projects, members, and roles (`Manager` / `Developer`)
- Tasks with comments and due dates
- Kanban board (`To do` / `In progress` / `Done`)
- Sprints (goal, dates, tasks, progress indicators)
- GitHub integration (commits and pull requests with date and link)
- Dashboard (task status, late tasks, sprint progress — real DB data only)
- 2 AI features (task description generation, sprint summary)
- Simple in-app notifications if time allows

## Out of Scope (Do NOT build)
- Chat / video
- HR / payroll / billing
- Time tracking
- AI code generation
- Other Git platforms (GitLab, Bitbucket, etc.)
- Full CI/CD
- Payments

## Tech Stack
- **Frontend (Web + Mobile)**: Single codebase using React Native + TypeScript, Expo (SDK 52), React Native Web, and Expo Router. No separate web project. `query-string` is pinned to `7.1.3` for `expo-router` compatibility.
- **Backend**: Python 3.12 + Flask REST API, SQLAlchemy ORM, Alembic migrations (Flask-Migrate), PostgreSQL via `psycopg[binary]` (`postgresql+psycopg://`).
- **Auth**: JWT (access ~15 min + refresh ~7 days), hashed passwords, refresh token rotation with hashed storage & reuse detection, rate limiting on login/register. Tokens stored in `expo-secure-store` on native and `HttpOnly` cookies (refresh cookie scoped to `/api/auth/refresh`) with CSRF double-submit protection on web.
- **GitHub**: GitHub App + GitHub REST API.
- **AI**: External API with a free tier, called **only** from Flask; key stored only on the backend.
- **Tests**: `pytest` (backend), Jest + React Native Testing Library (frontend).
- **Monorepo**: `/backend`, `/app`, `/docs`.

## Security & Architecture Rules
- Secrets live only in environment variables (`.env` is never committed; keep `.env.example` up to date).
- The Flask app must refuse to start in production mode with missing or default secret keys.
- Role and permission checks happen in the Flask backend — never only in the UI.
- Workspace permissions use `WorkspaceMember.role` (not `User.role`).
- Every screen must work on desktop web **and** on a phone (responsive layouts).
- Avoid libraries that do not support React Native Web.
- Platform-specific code lives in `.web.ts(x)` / `.native.ts(x)` files behind a shared interface.
- The app must keep working if the AI service is down.
- Dashboard indicators must use real database data only.
- Write clean, commented code and tests for each feature.

## Workflow Rules
1. Work in small steps. Before coding each step (or sub-part), show a short plan and wait for user approval.
2. After each step: run all tests (`pytest`, `npm test`, `npm run typecheck`), explain how to run/verify it (including Windows PowerShell migration commands when relevant), and suggest git commit message(s).
3. Never commit automatically, and never stage `.env`, `node_modules`, or `.venv`.

## Documentation Rule
A step is **not finished** until its documentation is updated. After each step update:
- `docs/progress.md` — what was built, key decisions, known limitations
- `docs/database.md` — updated Mermaid ER diagram and table descriptions
- `docs/api.md` (and OpenAPI/Swagger spec when present) — every new endpoint with method, path, required role, request/response example, error codes
- `docs/permissions.md` — Manager vs Developer table kept in sync with backend checks
- `docs/architecture.md` — if components or flows changed
- `README.md` and `docs/setup.md` — new commands, env variables, and troubleshooting entries

Docs must be in clear, simple language and verified against the real code. Never document features that do not exist yet. Include docs in the commit.

## Step Summary Rule (Two Layers)
At the end of every step and every part, save a detailed two-layer summary as `docs/steps/step-XX-summary.md` (and link it from `docs/README.md` and `docs/progress.md`).
- **Layer 1 — For Humans** (plain language, brief one-line explanation for any technical term):
  - What was built and why
  - What the user can now do (and what each role can or cannot do)
  - Key decisions and reasons behind them
  - How to test manually, step by step
  - Known limitations and what comes next
- **Layer 2 — For AI Agents and Developers** (precise and compact):
  - Files created or changed, with a one-line purpose each
  - Data model: tables, columns, relationships, constraints, cascades
  - Endpoints: method, path, required role, success and error codes
  - Invariants and rules that must never be broken
  - Conventions used (error format, pagination, validation, naming, test patterns)
  - Commands to migrate, run, and test
  - Gotchas and decisions to respect in later steps

## Current State (update after each step)
- **Step 1 (done)**: Monorepo scaffold (`/backend`, `/app`, `/docs`), Docker Compose PostgreSQL 16, Flask health check (`/api/health`), Expo SDK 52 + Expo Router + RN Web + Jest starter.
- **Step 2 (done)**: Auth & user model — `users` and `refresh_tokens` tables (migration `10f9d310c56c`), JWT access (15m) + rotating hashed refresh (7d) with reuse detection, web `HttpOnly` cookies (refresh scoped to `/api/auth/refresh`) + CSRF double-submit, native `expo-secure-store`, rate limiting (5/min/IP on login/register), production secret validation, Login/Register screens.
- **Part A Housekeeping (done)**: Switched backend DB driver to `psycopg[binary]==3.3.10` (`postgresql+psycopg://`), uninstalled `psycopg2-binary`, pinned `query-string` to `7.1.3`, added README Troubleshooting and `AGENTS.md`.
- **Step 3 Part B — Backend (done)**: `workspaces`, `workspace_members`, `projects`, and `project_members` tables (migration `af27769fc9bc`), RBAC decorators using ONLY `WorkspaceMember.role`, pagination & validation helpers, REST API for workspaces/members/projects/project members, `pytest` suite (22 tests).
- **Next**: Step 3 Part C (Frontend workspace/project/member screens + role-based navigation), then Part D (full `/docs` suite + `/api/docs` Swagger/OpenAPI).
