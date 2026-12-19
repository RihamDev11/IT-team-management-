# Project Architecture & Decisions

This folder will hold project documentation (architecture diagrams, API reference, database schema, and demo guide) as each step is built.

## Planned Architecture
- **Frontend (`/app`)**: Single React Native + TypeScript codebase using Expo, Expo Router, and React Native Web. Platform-specific code lives in `.web.ts(x)` / `.native.ts(x)` files behind shared interfaces.
- **Backend (`/backend`)**: Python + Flask REST API with SQLAlchemy ORM, Alembic migrations (via Flask-Migrate), and PostgreSQL.
- **Auth (Step 2)**: JWT access + rotating refresh tokens (hashed in DB). Native stores tokens in `expo-secure-store`; Web uses secure `HttpOnly` cookies with CSRF protection.
- **Role-Based Access Control (Step 3+)**: `Manager` / `Developer` permissions enforced on every Flask endpoint.
- **GitHub Integration (Step 6)**: GitHub App + REST API to fetch commits and pull requests.
- **AI Features (Step 8)**: Backend-only calls to a free-tier LLM API (task description generation & sprint summary) with graceful degradation if unavailable.

## Out of Scope
Chat/video, HR/payroll/billing, time tracking, AI code generation, other Git platforms, full CI/CD, and payments.

## Step Summaries
- [Step 3 Summary (Part A Housekeeping + Part B Backend)](./steps/step-03-summary.md)
