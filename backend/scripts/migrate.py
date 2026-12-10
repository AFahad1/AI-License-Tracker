"""Apply SQL migrations in supabase/migrations to the database in DATABASE_URL.

Each file runs once, in filename order, inside its own transaction. Applied files are
recorded in public.schema_migrations.

Usage (from backend/):  python -m scripts.migrate
"""

import sys

import psycopg

from app.config import REPO_ROOT, get_settings

MIGRATIONS_DIR = REPO_ROOT / "supabase" / "migrations"


def main() -> int:
    url = get_settings().database_url
    if not url:
        print("DATABASE_URL is not set (add it to the repo-root .env).", file=sys.stderr)
        return 1

    files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    with psycopg.connect(url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(
            """
            create table if not exists public.schema_migrations (
                version    text primary key,
                applied_at timestamptz not null default now()
            );
            alter table public.schema_migrations enable row level security;
            """
        )
        applied = {r[0] for r in conn.execute("select version from public.schema_migrations")}

        pending = [f for f in files if f.name not in applied]
        if not pending:
            print("Database is up to date.")
            return 0

        for f in pending:
            print(f"Applying {f.name} ...")
            with conn.transaction():
                conn.execute(f.read_text(encoding="utf-8"))
                conn.execute(
                    "insert into public.schema_migrations (version) values (%s)", (f.name,)
                )
        print(f"Applied {len(pending)} migration(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
