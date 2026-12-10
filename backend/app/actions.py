"""Seat actions: recording nudges, disables and restores, and settling nudges whose 7 days are up."""

from datetime import date, timedelta

from psycopg import Connection

from app.emails import NUDGE_DAYS, disable_email, nudge_email, restore_email

# Latest action per seat. 'restored' and 'kept' both mean the seat is back to Keep.
LATEST_SQL = """
    select distinct on (seat_id) seat_id, action, acted_at, due_on
    from seat_actions
    order by seat_id, acted_at desc, id desc
"""

INSERT_SQL = """
    insert into seat_actions (seat_id, action, acted_by, due_on, email_to, email_subject, email_body, note)
    values (%s, %s, %s, %s, %s, %s, %s, %s)
"""


def current_state(action: str | None) -> str:
    return {"nudged": "nudged", "disabled": "disabled"}.get(action or "", "keep")


def settle_due_nudges(conn: Connection) -> int:
    """Disable nudged seats whose 7 days are up and that haven't been used since the nudge.

    Seats used after the nudge go back to Keep. Runs whenever seats are listed, so no
    scheduled job is needed. Returns the number of seats settled.
    """
    due = conn.execute(
        f"""
        select l.seat_id, l.acted_at::date as nudged_on, s.full_name, s.email, s.vendor, s.plan, s.last_active_on
        from ({LATEST_SQL}) l
        join seats s using (seat_id)
        where l.action = 'nudged' and l.due_on <= current_date
        """
    ).fetchall()
    rows = []
    for seat in due:
        used_since = seat["last_active_on"] is not None and seat["last_active_on"] > seat["nudged_on"]
        if used_since:
            rows.append((seat["seat_id"], "kept", "System", None, None, None, None, "Used since the nudge"))
        else:
            subject, body = disable_email(seat, automatic=True)
            rows.append(
                (seat["seat_id"], "disabled", "System", None, seat["email"], subject, body,
                 f"Not used in the {NUDGE_DAYS} days after the nudge")
            )
    if rows:
        with conn.cursor() as cur:
            cur.executemany(INSERT_SQL, rows)
    return len(rows)


# What each request does, and which current states it applies to.
ALLOWED_FROM = {
    "disable": {"keep", "nudged"},
    "nudge": {"keep"},
    "restore": {"nudged", "disabled"},
}


def record(conn: Connection, seat_ids: list[str], request: str) -> dict:
    seats = conn.execute(
        f"""
        select s.seat_id, s.full_name, s.email, s.vendor, s.plan, l.action
        from seats s
        left join ({LATEST_SQL}) l using (seat_id)
        where s.seat_id = any(%s)
        order by s.seat_id
        """,
        [seat_ids],
    ).fetchall()

    today = date.today()
    due_on = today + timedelta(days=NUDGE_DAYS) if request == "nudge" else None
    rows, skipped, example = [], [], None
    for seat in seats:
        if current_state(seat["action"]) not in ALLOWED_FROM[request]:
            skipped.append(seat["seat_id"])
            continue
        if request == "nudge":
            action, (subject, body) = "nudged", nudge_email(seat, due_on)
        elif request == "disable":
            action, (subject, body) = "disabled", disable_email(seat)
        else:
            action, (subject, body) = "restored", restore_email(seat)
        rows.append((seat["seat_id"], action, "Maya", due_on, seat["email"], subject, body, None))
        if example is None:
            example = {"to": seat["email"], "subject": subject, "body": body}

    if rows:
        with conn.cursor() as cur:
            cur.executemany(INSERT_SQL, rows)

    found = {s["seat_id"] for s in seats}
    return {
        "action": request,
        "done": len(rows),
        "skipped": skipped,
        "not_found": [sid for sid in seat_ids if sid not in found],
        "due_on": due_on.isoformat() if due_on else None,
        "example_email": example,
    }
