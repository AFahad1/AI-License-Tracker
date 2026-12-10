from fastapi import APIRouter, Depends
from psycopg import Connection

from app.db import get_conn

router = APIRouter(prefix="/api/departments", tags=["departments"])


@router.get("/usage")
def department_usage(conn: Connection = Depends(get_conn)) -> list[dict]:
    """Seats, activity and cost per department over the last 30 days."""
    return conn.execute(
        """
        with seats as (
            select e.department_id, la.id as assignment_id, la.employee_id,
                   l.cost_per_seat_monthly
            from license_assignments la
            join employees e on e.id = la.employee_id
            join licenses l  on l.id = la.license_id
            where la.revoked_on is null
        ),
        usage30 as (
            select assignment_id, sum(prompts) as prompts
            from usage_daily
            where usage_date >= current_date - 30
            group by assignment_id
        )
        select d.id as department_id, d.name as department,
               (select count(*) from employees e
                 where e.department_id = d.id and e.status <> 'left') as headcount,
               count(s.assignment_id)                              as seats_assigned,
               count(distinct s.employee_id) filter (where u.prompts > 0) as active_users_30d,
               coalesce(sum(u.prompts), 0)                         as prompts_30d,
               coalesce(sum(s.cost_per_seat_monthly), 0)           as monthly_cost
        from departments d
        left join seats s   on s.department_id = d.id
        left join usage30 u on u.assignment_id = s.assignment_id
        group by d.id, d.name
        order by monthly_cost desc
        """
    ).fetchall()
