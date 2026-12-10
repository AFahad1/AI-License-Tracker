-- AI License Tracker: initial schema (single organisation, no end-user auth).
-- The FastAPI backend connects with the Postgres connection string, which bypasses RLS.
-- RLS is enabled with no policies so Supabase's public REST API (anon key) cannot read anything.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table departments (
    id          uuid primary key default gen_random_uuid(),
    name        text not null unique,
    cost_center text,
    created_at  timestamptz not null default now()
);

create table employees (
    id            uuid primary key default gen_random_uuid(),
    full_name     text not null,
    email         text not null unique,
    job_title     text,
    department_id uuid references departments(id) on delete set null,
    status        text not null default 'active' check (status in ('active', 'on_leave', 'left')),
    hired_on      date,
    created_at    timestamptz not null default now()
);
create index employees_department_idx on employees(department_id);

create table vendors (
    id         uuid primary key default gen_random_uuid(),
    name       text not null unique,
    website    text,
    created_at timestamptz not null default now()
);

create table ai_tools (
    id         uuid primary key default gen_random_uuid(),
    vendor_id  uuid not null references vendors(id) on delete cascade,
    name       text not null unique,
    category   text not null check (category in ('chat_assistant', 'coding_assistant', 'productivity_suite', 'image_generation', 'other')),
    created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Licences (a purchased subscription / contract for a tool)
-- ---------------------------------------------------------------------------
create table licenses (
    id                    uuid primary key default gen_random_uuid(),
    tool_id               uuid not null references ai_tools(id) on delete cascade,
    plan_name             text not null,
    seats_purchased       integer not null check (seats_purchased >= 0),
    cost_per_seat_monthly numeric(10, 2) not null check (cost_per_seat_monthly >= 0),
    currency              char(3) not null default 'GBP',
    billing_cycle         text not null default 'annual' check (billing_cycle in ('monthly', 'annual')),
    start_date            date not null,
    renewal_date          date not null,
    status                text not null default 'active' check (status in ('active', 'cancelled', 'expired')),
    notes                 text,
    created_at            timestamptz not null default now()
);
create index licenses_tool_idx on licenses(tool_id);

-- Which employee holds a seat on which licence
create table license_assignments (
    id          uuid primary key default gen_random_uuid(),
    license_id  uuid not null references licenses(id) on delete cascade,
    employee_id uuid not null references employees(id) on delete cascade,
    assigned_on date not null default current_date,
    revoked_on  date,
    created_at  timestamptz not null default now(),
    check (revoked_on is null or revoked_on >= assigned_on)
);
-- One active seat per employee per licence
create unique index license_assignments_one_active_idx
    on license_assignments(license_id, employee_id) where revoked_on is null;
create index license_assignments_employee_idx on license_assignments(employee_id);

-- ---------------------------------------------------------------------------
-- Usage (one row per seat per day)
-- ---------------------------------------------------------------------------
create table usage_daily (
    id             bigint generated always as identity primary key,
    assignment_id  uuid not null references license_assignments(id) on delete cascade,
    usage_date     date not null,
    sessions       integer not null default 0 check (sessions >= 0),
    prompts        integer not null default 0 check (prompts >= 0),
    active_minutes integer not null default 0 check (active_minutes >= 0),
    tokens_used    bigint  not null default 0 check (tokens_used >= 0),
    unique (assignment_id, usage_date)
);
create index usage_daily_date_idx on usage_daily(usage_date);

-- ---------------------------------------------------------------------------
-- Reporting views
-- ---------------------------------------------------------------------------
create view v_license_utilization as
with seats as (
    select license_id, count(*) as seats_assigned
    from license_assignments
    where revoked_on is null
    group by license_id
),
active as (
    select la.license_id, count(distinct la.employee_id) as active_users_30d
    from usage_daily u
    join license_assignments la on la.id = u.assignment_id
    where u.usage_date >= current_date - 30 and u.prompts > 0
    group by la.license_id
)
select
    l.id                                       as license_id,
    t.name                                     as tool_name,
    v.name                                     as vendor_name,
    t.category,
    l.plan_name,
    l.seats_purchased,
    coalesce(s.seats_assigned, 0)              as seats_assigned,
    coalesce(a.active_users_30d, 0)            as active_users_30d,
    l.seats_purchased - coalesce(s.seats_assigned, 0)            as seats_unassigned,
    coalesce(s.seats_assigned, 0) - coalesce(a.active_users_30d, 0) as seats_idle,
    l.cost_per_seat_monthly,
    l.currency,
    l.seats_purchased * l.cost_per_seat_monthly as monthly_cost,
    case when coalesce(a.active_users_30d, 0) > 0
         then round(l.seats_purchased * l.cost_per_seat_monthly / a.active_users_30d, 2)
    end                                        as cost_per_active_user,
    l.renewal_date,
    l.status
from licenses l
join ai_tools t on t.id = l.tool_id
join vendors v  on v.id = t.vendor_id
left join seats s  on s.license_id = l.id
left join active a on a.license_id = l.id;

-- ---------------------------------------------------------------------------
-- Lock down Supabase's auto-generated REST API: RLS on, no policies.
-- ---------------------------------------------------------------------------
alter table departments         enable row level security;
alter table employees           enable row level security;
alter table vendors             enable row level security;
alter table ai_tools            enable row level security;
alter table licenses            enable row level security;
alter table license_assignments enable row level security;
alter table usage_daily         enable row level security;

-- Views run with the owner's rights by default; make this one respect the caller's RLS instead.
alter view v_license_utilization set (security_invoker = true);
