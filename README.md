# DevFlow — Project Management Platform for Software Teams

Final-year project: a cross-platform (Web + Mobile) project management platform built from a single React Native (Expo) codebase with a Flask + PostgreSQL REST API backend.

## Monorepo Structure

```text
.
├── backend/            # Python + Flask REST API, SQLAlchemy, Alembic, pytest
├── app/                # React Native + TypeScript (Expo, Expo Router, RN Web, Jest)
├── docs/               # Architecture and API documentation
├── docker-compose.yml  # Local PostgreSQL database only
└── .env.example        # Docker Compose environment template
```

## Features (Planned Roadmap)
- Workspaces, projects, members, and roles (`Manager` / `Developer` enforced in Flask)
- Tasks with comments, due dates, and Kanban board (`To do` / `In progress` / `Done`)
- Sprints with goal, dates, task assignment, and progress indicators
- GitHub App integration (commits & pull requests with dates and links)
- Dashboard backed by real database data (task status, late tasks, sprint progress)
- Two resilient AI features called only from Flask (task description generation, sprint summary)

## How to Run (Windows PowerShell)

### 1. Start PostgreSQL (Docker Compose)
```powershell
Copy-Item .env.example .env
docker compose up -d
```
To check database status or stop it:
```powershell
docker compose ps
docker compose down
```

### 2. Backend (Flask API)
> Use the Python Launcher (`py`) instead of the Windows Store `python.exe` alias.

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env

# Run database migrations (with PostgreSQL running)
$env:FLASK_APP = "run:app"
flask db upgrade

python run.py
```
The API will be available at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

Common Alembic / Flask-Migrate commands (from `backend/` with `.venv` active):
```powershell
$env:FLASK_APP = "run:app"
flask db upgrade      # apply pending migrations
flask db downgrade    # roll back one migration
flask db current      # show current revision
```

Run backend tests (inside `backend/` with `.venv` active):
```powershell
pytest
```

### 3. Frontend (Expo Web & Mobile)
Open a second PowerShell terminal:
```powershell
cd app
npm install
Copy-Item .env.example .env
```
- Run on **Web**:
  ```powershell
  npm run web
  ```
- Run on **Mobile** (Expo Go / Emulator):
  ```powershell
  npm start
  ```
  > On a physical phone, set `EXPO_PUBLIC_API_URL` in `app/.env` to your PC's LAN IP (e.g. `http://192.168.1.10:5000`).

Run frontend tests (inside `app/`):
```powershell
npm test
```

## Security Notes
- Never commit `.env` files — only `.env.example` templates are tracked.
- All secrets (JWT keys, GitHub App keys, AI API key) live strictly on the backend.
- Role and permission checks are enforced in the Flask backend, never only in the UI.
