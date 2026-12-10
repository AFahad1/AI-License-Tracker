from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.db import get_conn

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/summary")
def summary(conn: Connection = Depends(get_conn)) -> dict:
    """Headline numbers for the dashboard, across all active licences."""
    return conn.execute(
        """
        select
            count(*)                                        as total_licenses,
            coalesce(sum(seats_purchased), 0)::int          as seats_purchased,
            coalesce(sum(seats_assigned), 0)::int           as seats_assigned,
            coalesce(sum(active_users_30d), 0)::int         as active_seats_30d,
            coalesce(sum(seats_unassigned), 0)::int         as seats_unassigned,
            coalesce(sum(seats_idle), 0)::int               as seats_idle,
            coalesce(sum(monthly_cost), 0)                  as monthly_spend,
            coalesce(sum((seats_unassigned + seats_idle) * cost_per_seat_monthly), 0)
                                                            as monthly_spend_unused,
            count(*) filter (where renewal_date <= current_date + 90) as renewals_next_90d
        from v_license_utilization
        where status = 'active'
        """
    ).fetchone()


@router.get("/usage/trend")
def usage_trend(
    days: int = Query(30, ge=7, le=365),
    conn: Connection = Depends(get_conn),
) -> list[dict]:
    """Daily active users and prompts per tool."""
    return conn.execute(
        """
        select u.usage_date,
               t.name                                   as tool_name,
               count(distinct la.employee_id) filter (where u.prompts > 0) as active_users,
               sum(u.prompts)::bigint                   as prompts
        from usage_daily u
        join license_assignments la on la.id = u.assignment_id
        join licenses l             on l.id = la.license_id
        join ai_tools t             on t.id = l.tool_id
        where u.usage_date >= current_date - %(days)s
        group by u.usage_date, t.name
        order by u.usage_date, t.name
        """,
        {"days": days},
    ).fetchall()


@router.get("/employees/idle")
def idle_employees(
    days: int = Query(30, ge=7, le=365),
    conn: Connection = Depends(get_conn),
) -> list[dict]:
    """Employees holding a seat who have not used that tool in the last `days` days."""
    return conn.execute(
        """
        select e.id as employee_id, e.full_name, e.email, e.status as employee_status,
               d.name as department, t.name as tool_name, la.assigned_on,
               max(u.usage_date) filter (where u.prompts > 0) as last_active_on,
               l.cost_per_seat_monthly
        from license_assignments la
        join employees e        on e.id = la.employee_id
        left join departments d on d.id = e.department_id
        join licenses l         on l.id = la.license_id
        join ai_tools t         on t.id = l.tool_id
        left join usage_daily u on u.assignment_id = la.id
        where la.revoked_on is null
        group by e.id, d.name, t.name, la.assigned_on, l.cost_per_seat_monthly
        having coalesce(max(u.usage_date) filter (where u.prompts > 0), date '1900-01-01')
               < current_date - %(days)s
        order by last_active_on nulls first, e.full_name
        """,
        {"days": days},
    ).fetchall()
