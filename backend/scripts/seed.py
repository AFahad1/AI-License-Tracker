"""Fill the database with realistic mock data. DELETES all existing data first.

The data is deterministic (fixed random seed), so every run produces the same organisation:
departments, ~180 employees, 6 AI tools with licences, seat assignments and 90 days of
daily usage. Seat holders get a usage "persona" so the dashboard shows a realistic mix of
power users, regular users, occasional users and people who never touch their seat.

Usage (from backend/):  python -m scripts.seed --yes
"""

import argparse
import math
import random
import sys
import uuid
from datetime import date, timedelta

import psycopg

from app.config import get_settings

RNG = random.Random(42)
TODAY = date.today()
USAGE_DAYS = 90
EMAIL_DOMAIN = "example.com"

DEPARTMENTS = [
    ("Engineering", "CC-100", 45),
    ("Product", "CC-110", 12),
    ("Design", "CC-120", 10),
    ("Data & Analytics", "CC-130", 12),
    ("Marketing", "CC-200", 16),
    ("Sales", "CC-210", 24),
    ("Customer Success", "CC-220", 18),
    ("Finance", "CC-300", 12),
    ("People & HR", "CC-310", 9),
    ("Legal", "CC-320", 6),
    ("IT Operations", "CC-400", 14),
]

FIRST_NAMES = """Amelia Oliver Isla George Ava Noah Mia Leo Ivy Arthur Grace Oscar Freya Harry Lily
Jack Sophia Theo Emily Finley Aisha Omar Priya Arjun Fatima Yusuf Chloe Daniel Zara Samuel Hannah
Ethan Maya Lucas Nadia Ryan Elena Marco Sofia Kofi Amara Tom Ruby Ben Layla Adam Eva Liam Nora""".split()
LAST_NAMES = """Smith Jones Taylor Brown Williams Wilson Johnson Davies Patel Wright Khan Walker
Robinson Thompson White Hughes Edwards Green Hall Wood Harris Lewis Martin Jackson Clarke Ahmed
Okafor Nguyen Rossi Kowalski Silva Murphy Chen Ali Hussain Evans Turner Hill Moore Cooper""".split()

# vendor, website, tool, category, plan, seats, cost/seat/month (GBP), billing, start offset (days),
# departments eligible for seats (None = everyone)
TOOLS = [
    ("OpenAI", "https://openai.com", "ChatGPT Enterprise", "chat_assistant", "Enterprise",
     110, 48.00, "annual", 300, None),
    ("Anthropic", "https://anthropic.com", "Claude for Work", "chat_assistant", "Team",
     60, 25.00, "annual", 200, ["Engineering", "Product", "Data & Analytics", "Legal", "Design"]),
    ("GitHub", "https://github.com", "GitHub Copilot", "coding_assistant", "Business",
     55, 15.50, "monthly", 400, ["Engineering", "Data & Analytics", "IT Operations"]),
    ("Microsoft", "https://microsoft.com", "Microsoft 365 Copilot", "productivity_suite",
     "Business", 90, 24.70, "annual", 150,
     ["Sales", "Customer Success", "Finance", "People & HR", "Marketing", "Legal", "Product"]),
    ("Google", "https://google.com", "Gemini for Workspace", "productivity_suite", "Business",
     40, 16.00, "annual", 100, ["Marketing", "Sales", "Customer Success"]),
    ("Midjourney", "https://midjourney.com", "Midjourney", "image_generation", "Pro",
     12, 46.00, "monthly", 250, ["Design", "Marketing"]),
]

# persona: (probability, chance of using on a given workday, prompts range when used)
PERSONAS = {
    "power": (0.20, 0.92, (20, 70)),
    "regular": (0.38, 0.65, (4, 20)),
    "occasional": (0.24, 0.20, (1, 5)),
    "dormant": (0.18, 0.0, (0, 0)),
}


def pick_persona() -> str:
    r, acc = RNG.random(), 0.0
    for name, (p, _, _) in PERSONAS.items():
        acc += p
        if r < acc:
            return name
    return "regular"


def build_employees(dept_ids: dict[str, uuid.UUID]) -> list[tuple]:
    rows, used_emails = [], set()
    for dept, _, headcount in DEPARTMENTS:
        for _ in range(headcount):
            while True:
                first, last = RNG.choice(FIRST_NAMES), RNG.choice(LAST_NAMES)
                email = f"{first}.{last}@{EMAIL_DOMAIN}".lower()
                if email not in used_emails:
                    used_emails.add(email)
                    break
            status = RNG.choices(["active", "on_leave", "left"], [0.91, 0.04, 0.05])[0]
            hired = TODAY - timedelta(days=RNG.randint(60, 2500))
            rows.append((uuid.uuid4(), f"{first} {last}", email, None, dept_ids[dept], status, hired))
    return rows


def usage_for(assignment_id: uuid.UUID, persona: str, start: date, stop: date | None) -> list[tuple]:
    _, p_use, (lo, hi) = PERSONAS[persona]
    rows = []
    first_day = max(start, TODAY - timedelta(days=USAGE_DAYS))
    last_day = min(stop or TODAY, TODAY)
    day = first_day
    while day <= last_day:
        # Dormant users sometimes tried the tool early on, then stopped.
        p = p_use
        if persona == "dormant" and (TODAY - day).days > 45:
            p = 0.15
            lo, hi = 1, 4
        if day.weekday() >= 5:
            p *= 0.1
        if p and RNG.random() < p:
            prompts = RNG.randint(lo, hi)
            sessions = max(1, math.ceil(prompts / RNG.randint(3, 8)))
            minutes = prompts * RNG.randint(1, 4)
            tokens = prompts * RNG.randint(400, 2500)
            rows.append((assignment_id, day, sessions, prompts, minutes, tokens))
        day += timedelta(days=1)
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--yes", action="store_true", help="confirm wiping existing data")
    args = parser.parse_args()
    if not args.yes:
        print("This deletes ALL data in the database. Re-run with --yes to continue.")
        return 1

    url = get_settings().database_url
    if not url:
        print("DATABASE_URL is not set (add it to the repo-root .env).", file=sys.stderr)
        return 1

    dept_ids = {name: uuid.uuid4() for name, _, _ in DEPARTMENTS}
    employees = build_employees(dept_ids)
    titles = ["Associate", "Specialist", "Senior Specialist", "Lead", "Manager", "Director"]
    employees = [
        (eid, name, email, f"{RNG.choice(titles)}", did, status, hired)
        for eid, name, email, _, did, status, hired in employees
    ]
    dept_name_by_id = {v: k for k, v in dept_ids.items()}

    vendors, tools, licenses, assignments, usage = [], [], [], [], []
    for (vendor, site, tool, cat, plan, seats, cost, cycle, start_off, depts) in TOOLS:
        vid, tid, lid = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
        start = TODAY - timedelta(days=start_off)
        renewal = start + timedelta(days=365)
        while renewal <= TODAY:
            renewal += timedelta(days=365)
        vendors.append((vid, vendor, site))
        tools.append((tid, vid, tool, cat))
        licenses.append((lid, tid, plan, seats, cost, "GBP", cycle, start, renewal, "active"))

        eligible = [e for e in employees if depts is None or dept_name_by_id[e[4]] in depts]
        RNG.shuffle(eligible)
        n_assigned = min(len(eligible), round(seats * RNG.uniform(0.80, 0.97)))
        for emp in eligible[:n_assigned]:
            aid = uuid.uuid4()
            assigned_on = start + timedelta(days=RNG.randint(0, max(1, (TODAY - start).days - 20)))
            # Most leavers lose their seat; a few still hold one (a real-world finding to surface).
            revoked_on = None
            if emp[5] == "left" and RNG.random() < 0.6:
                revoked_on = min(TODAY, assigned_on + timedelta(days=RNG.randint(10, 120)))
            persona = "dormant" if emp[5] == "left" else pick_persona()
            assignments.append((aid, lid, emp[0], assigned_on, revoked_on))
            usage.extend(usage_for(aid, persona, assigned_on, revoked_on))

    with psycopg.connect(url, prepare_threshold=None) as conn:
        conn.execute(
            "truncate usage_daily, license_assignments, licenses, ai_tools, vendors, "
            "employees, departments restart identity cascade"
        )
        with conn.cursor() as cur:
            cur.executemany(
                "insert into departments (id, name, cost_center) values (%s, %s, %s)",
                [(dept_ids[n], n, cc) for n, cc, _ in DEPARTMENTS],
            )
            copies = [
                ("employees (id, full_name, email, job_title, department_id, status, hired_on)", employees),
                ("vendors (id, name, website)", vendors),
                ("ai_tools (id, vendor_id, name, category)", tools),
                ("licenses (id, tool_id, plan_name, seats_purchased, cost_per_seat_monthly, currency, "
                 "billing_cycle, start_date, renewal_date, status)", licenses),
                ("license_assignments (id, license_id, employee_id, assigned_on, revoked_on)", assignments),
                ("usage_daily (assignment_id, usage_date, sessions, prompts, active_minutes, tokens_used)", usage),
            ]
            for target, rows in copies:
                with cur.copy(f"copy {target} from stdin") as cp:
                    for row in rows:
                        cp.write_row(row)
        conn.commit()

    print(
        f"Seeded {len(DEPARTMENTS)} departments, {len(employees)} employees, {len(tools)} tools, "
        f"{len(assignments)} seat assignments, {len(usage)} daily usage rows."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
