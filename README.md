# AI License Tracker

Helps the Head of IT see how the organisation's AI licences (ChatGPT, Claude, Copilot, Gemini…)
are actually used: seat utilisation, idle seats, spend per active user, usage by department,
and upcoming renewals. One organisation, no login. The website shows every seat in a table with a filter for every column.

## Architecture

```
frontend/  Next.js (TypeScript, Tailwind)  ──HTTP──▶  backend/  FastAPI (Python 3.12)  ──SQL──▶  Supabase Postgres
            Render web service                          Render web service                      supabase/migrations/*.sql
```

| Piece | Tech | Hosted on |
|---|---|---|
| Frontend | Next.js 16, React 19, Tailwind 4 | Render (Node web service) |
| Backend API | FastAPI, psycopg 3 (connection pool) | Render (Python web service) |
| Database | Postgres | Supabase |
| Schema | Plain SQL migrations in `supabase/migrations/` | applied by `backend/scripts/migrate.py` |
| Seat data | `data/seats.csv` (git-ignored), loaded by `backend/scripts/import_seats.py` | — |

Only the backend talks to the database. Row-level security is enabled on every table with
no policies, so Supabase's public REST API (anon key) cannot read the data.

## Configuration

All local settings live in one **repo-root `.env`** (git-ignored), shared by both apps.
`.env.example` documents every variable. On Render, set the same variables in the dashboard.

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | backend | Supabase → Project Settings → Database → connection string (pooler URI) |
| `CORS_ORIGINS` | backend | Comma-separated frontend URLs |
| `NEXT_PUBLIC_API_URL` | frontend | Backend URL; baked in at build time |

## Local development

```bash
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements-dev.txt
python -m scripts.migrate         # create tables in Supabase
python -m scripts.import_seats --yes  # load data/seats.csv (replaces the seats table)
uvicorn app.main:app --reload     # http://localhost:8000  (API docs at /docs)
pytest

# Frontend (second terminal)
cd frontend
npm install
npm run dev                       # http://localhost:3000
```

## API

| Endpoint | Returns |
|---|---|
| `GET /health`, `GET /health/db` | Liveness, database connectivity |
| `GET /api/seats` | Every licence seat as stored, plus its current Action (Keep / Nudged / Disabled) and Action date. Nudges past their 7 days are settled first |
| `POST /api/actions` | `{"action": "disable" \| "nudge" \| "restore", "seat_ids": [...]}`: records the action and the email text for each seat |
| `GET /api/actions` | The action log (`seat_actions` table), newest first |

## Database changes

Add a new file in `supabase/migrations/` named `YYYYMMDDHHMMSS_description.sql`, then run
`python -m scripts.migrate`. Each file runs once; applied files are recorded in `schema_migrations`.
Never edit a migration that has already been applied. Add a new one instead.

## Deploying to Render

1. Push this repo to GitHub.
2. In Render: **New → Blueprint**, select the repo. `render.yaml` creates both services.
3. Fill in the secret env vars when prompted: `DATABASE_URL` and `CORS_ORIGINS` (frontend URL) on
   the API, and `NEXT_PUBLIC_API_URL` (API URL) on the web service.
4. Run the migrations and the seats import from your machine against the Supabase database (see above).

Pushes to `main` redeploy both services automatically.
