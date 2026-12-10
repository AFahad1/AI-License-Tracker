from typing import Literal

from fastapi import APIRouter, Depends
from psycopg import Connection
from pydantic import BaseModel, Field

from app.actions import record
from app.db import get_conn

router = APIRouter(prefix="/api/actions", tags=["actions"])


class ActionRequest(BaseModel):
    seat_ids: list[str] = Field(min_length=1, max_length=2000)
    action: Literal["disable", "nudge", "restore"]


@router.post("")
def take_action(req: ActionRequest, conn: Connection = Depends(get_conn)) -> dict:
    """Disable (recall), nudge or restore seats. Records each one with the email that goes out."""
    return record(conn, list(dict.fromkeys(req.seat_ids)), req.action)


@router.get("")
def action_log(limit: int = 500, conn: Connection = Depends(get_conn)) -> list[dict]:
    """Every action taken, newest first."""
    return conn.execute(
        """
        select a.id, a.seat_id, s.full_name, a.action, a.acted_at, a.acted_by, a.due_on,
               a.email_to, a.email_subject, a.note
        from seat_actions a
        left join seats s using (seat_id)
        order by a.acted_at desc, a.id desc
        limit %s
        """,
        [max(1, min(limit, 5000))],
    ).fetchall()
