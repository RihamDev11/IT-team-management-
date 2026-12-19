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

## Troubleshooting (Windows PowerShell)

### `psycopg` / `psycopg2` driver mismatch
The backend uses **`psycopg` v3** (`psycopg[binary]`) and SQLAlchemy expects the `postgresql+psycopg://` scheme. If you see `ModuleNotFoundError: No module named 'psycopg2'`:
- Update `DATABASE_URL` in `backend/.env` from `postgresql://...` to `postgresql+psycopg://...`.
- Make sure `backend/.venv` is active and run `pip install -r requirements.txt` inside `backend/`.

### `query-string` version for `expo-router`
`query-string` is pinned to **`7.1.3`** in `app/package.json` to stay compatible with `expo-router` and CommonJS/Metro resolution in Expo SDK 52. Do not upgrade it to v8+/v9+ (ESM-only) unless upgrading Expo Router accordingly. If Metro errors mention `query-string`, run `npm install` inside `app/` and clear cache with `npx expo start --clear`.

### Docker `.env` missing
If `docker compose up -d` complains that `.env` cannot be found, you are missing the root `.env` file (separate from `backend/.env`). From the **repo root**:
```powershell
Copy-Item .env.example .env
docker compose up -d
```

### CORS errors or "Offline" API status in the app
- Confirm the Flask API is running (`http://localhost:5000/api/health`).
- Check `CORS_ORIGINS` in `backend/.env` includes the exact browser URL (e.g., `http://localhost:8081` or `http://localhost:19006`).
- On local HTTP (`http://localhost`), keep `COOKIE_SECURE=false` in `backend/.env`; otherwise browsers drop `HttpOnly` auth cookies.
- On a **physical phone**, `localhost` points to the phone itself — set `EXPO_PUBLIC_API_URL` in `app/.env` to your PC's LAN IP (e.g., `http://192.168.1.10:5000`) and restart Expo.

### Running commands from the wrong folder
- **Repo root** (`devmobile_project/`): `docker compose up -d`, `docker compose ps`, `git ...`
- **Backend** (`devmobile_project/backend/`): `.\.venv\Scripts\Activate.ps1`, `flask db upgrade`, `python run.py`, `pytest`
- **Frontend** (`devmobile_project/app/`): `npm install`, `npm run web`, `npm start`, `npm test`, `npm run typecheck`

## Security Notes
- Never commit `.env` files — only `.env.example` templates are tracked.
- All secrets (JWT keys, GitHub App keys, AI API key) live strictly on the backend.
- Role and permission checks are enforced in the Flask backend, never only in the UI.
