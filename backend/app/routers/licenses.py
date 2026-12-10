from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import Connection

from app.db import get_conn

router = APIRouter(prefix="/api/licenses", tags=["licenses"])


@router.get("")
def list_licenses(conn: Connection = Depends(get_conn)) -> list[dict]:
    """Every licence with seat utilisation and cost figures."""
    return conn.execute(
        "select * from v_license_utilization order by monthly_cost desc"
    ).fetchall()


@router.get("/{license_id}")
def get_license(license_id: UUID, conn: Connection = Depends(get_conn)) -> dict:
    row = conn.execute(
        "select * from v_license_utilization where license_id = %s", (license_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Licence not found")
    return row


@router.get("/{license_id}/assignments")
def license_assignments(license_id: UUID, conn: Connection = Depends(get_conn)) -> list[dict]:
    """Seat holders for one licence with their last-30-day usage."""
    return conn.execute(
        """
        select la.id as assignment_id, e.id as employee_id, e.full_name, e.email,
               e.status as employee_status, d.name as department, la.assigned_on,
               coalesce(sum(u.prompts) filter (where u.usage_date >= current_date - 30), 0)::bigint
                   as prompts_30d,
               count(u.*) filter (where u.usage_date >= current_date - 30 and u.prompts > 0)
                   as active_days_30d,
               max(u.usage_date) filter (where u.prompts > 0) as last_active_on
        from license_assignments la
        join employees e        on e.id = la.employee_id
        left join departments d on d.id = e.department_id
        left join usage_daily u on u.assignment_id = la.id
        where la.license_id = %s and la.revoked_on is null
        group by la.id, e.id, d.name
        order by prompts_30d desc
        """,
        (license_id,),
    ).fetchall()
