from datetime import date

from app.actions import ALLOWED_FROM, current_state
from app.emails import disable_email, nudge_email


def test_current_state():
    assert current_state(None) == "keep"
    assert current_state("restored") == "keep"
    assert current_state("kept") == "keep"
    assert current_state("nudged") == "nudged"
    assert current_state("disabled") == "disabled"


def test_allowed_transitions():
    assert "keep" in ALLOWED_FROM["nudge"] and "disabled" not in ALLOWED_FROM["nudge"]
    assert "disabled" not in ALLOWED_FROM["disable"]
    assert "keep" not in ALLOWED_FROM["restore"]


def test_emails():
    seat = {"full_name": "Ada Lovelace", "vendor": "Claude", "plan": "Team"}
    subject, body = nudge_email(seat, date(2026, 12, 17))
    assert "17 Dec 2026" in subject and "Hi Ada" in body and "7 days" in body
    subject, body = disable_email({"full_name": None, "vendor": "Copilot", "plan": None})
    assert subject == "Your Copilot licence has been recalled" and "Hi there" in body
