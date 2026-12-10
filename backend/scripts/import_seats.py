"""Load seats.csv into the `seats` table. REPLACES all rows currently in that table.

Values are loaded exactly as they appear in the CSV (blank -> NULL, 0/1 -> boolean).
Any tidying (team-name variants, email case) happens only in the website's display.

Usage (from backend/):  python -m scripts.import_seats --yes [--file ../data/seats.csv]
"""

import argparse
import sys
from pathlib import Path

import psycopg

from app.config import REPO_ROOT, get_settings

DEFAULT_FILE = REPO_ROOT / "data" / "seats.csv"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", type=Path, default=DEFAULT_FILE)
    parser.add_argument("--yes", action="store_true", help="confirm replacing the seats table")
    args = parser.parse_args()
    if not args.yes:
        print("This replaces every row in the seats table. Re-run with --yes to continue.")
        return 1

    url = get_settings().database_url
    if not url:
        print("DATABASE_URL is not set (add it to the repo-root .env).", file=sys.stderr)
        return 1
    if not args.file.exists():
        print(f"CSV not found: {args.file}", file=sys.stderr)
        return 1

    with open(args.file, encoding="utf-8-sig") as f:
        header = f.readline().strip()
        columns = ", ".join(c.strip() for c in header.split(","))
        with psycopg.connect(url, prepare_threshold=None) as conn:
            conn.execute("truncate seats")
            with conn.cursor().copy(
                f"copy seats ({columns}) from stdin with (format csv)"
            ) as cp:
                while chunk := f.read(65536):
                    cp.write(chunk)
            count = conn.execute("select count(*) from seats").fetchone()[0]
            conn.commit()

    print(f"Imported {count} rows into seats.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
