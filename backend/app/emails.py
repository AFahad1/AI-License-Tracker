"""Email text for seat actions.

No email service is connected yet: the text is stored with each action so it can be
shown to Maya, and a real sender can later be plugged in where actions are recorded.
"""

from datetime import date

NUDGE_DAYS = 7


def _first_name(seat: dict) -> str:
    name = (seat.get("full_name") or "").strip()
    return name.split()[0] if name else "there"


def _tool(seat: dict) -> str:
    # Plan names are full product names ("ChatGPT Enterprise"); fall back to the vendor.
    return seat.get("plan") or seat.get("vendor") or "AI"


def _fmt(d: date) -> str:
    return f"{d.day} {d.strftime('%b %Y')}"


def nudge_email(seat: dict, due_on: date) -> tuple[str, str]:
    subject = f"Your {_tool(seat)} licence will be deactivated on {_fmt(due_on)}"
    body = (
        f"Hi {_first_name(seat)},\n\n"
        f"You haven't used your {_tool(seat)} licence much recently. "
        f"If you don't use it in the next {NUDGE_DAYS} days, your account will be deactivated "
        f"on {_fmt(due_on)} and the licence passed to someone who needs it.\n\n"
        "If you still need it, just start using it again and nothing will change.\n\n"
        "Thanks,\nIT"
    )
    return subject, body


def disable_email(seat: dict, automatic: bool = False) -> tuple[str, str]:
    subject = f"Your {_tool(seat)} licence has been recalled"
    reason = (
        f"we let you know {NUDGE_DAYS} days ago and it still hasn't been used"
        if automatic
        else "it hasn't been used in the last 30 days"
    )
    body = (
        f"Hi {_first_name(seat)},\n\n"
        f"We've recalled your {_tool(seat)} licence because {reason}.\n\n"
        "If you need it back, reply to this email and we'll restore it.\n\n"
        "Thanks,\nIT"
    )
    return subject, body


def restore_email(seat: dict) -> tuple[str, str]:
    subject = f"Your {_tool(seat)} licence is back"
    body = (
        f"Hi {_first_name(seat)},\n\n"
        f"Your {_tool(seat)} licence is active again. Nothing else is needed from you.\n\n"
        "Thanks,\nIT"
    )
    return subject, body
