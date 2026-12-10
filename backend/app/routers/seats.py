from fastapi import APIRouter, Depends
from psycopg import Connection

from app.actions import LATEST_SQL, settle_due_nudges
from app.db import get_conn

router = APIRouter(prefix="/api/seats", tags=["seats"])


@router.get("")
def list_seats(conn: Connection = Depends(get_conn)) -> list[dict]:
    """Every licence seat as stored, plus its current Action and Action date.

    Nudges whose 7 days are up are settled first (disabled, or back to Keep if used).
    """
    settle_due_nudges(conn)
    return conn.execute(
        f"""
        select s.*,
               case l.action when 'nudged' then 'Nudged' when 'disabled' then 'Disabled' else 'Keep' end as action,
               l.acted_at::date as action_on,
               case when l.action = 'nudged' then l.due_on end as action_due_on
        from seats s
        left join ({LATEST_SQL}) l using (seat_id)
        order by s.seat_id
        """
    ).fetchall()
