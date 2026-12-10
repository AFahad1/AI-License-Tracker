-- Replace the mock schema with the real seats data (one row per licence seat, from seats.csv).

drop view  if exists v_license_utilization;
drop table if exists usage_daily, license_assignments, licenses, ai_tools, vendors, employees, departments cascade;

create table seats (
    seat_id                    text primary key,
    employee_id                text not null,
    full_name                  text,
    email                      text,
    team                       text,
    seniority_level            text,
    is_leadership              boolean,
    vendor                     text,
    plan                       text,
    assigned_on                date,
    cost_per_month             numeric(10, 2),
    status                     text,
    double_flag                boolean,
    on_leave                   boolean,
    leave_days_30d             integer,
    returned_from_leave_on     date,
    available_days_30d         integer,
    last_active_on             date,
    active_days_30d            integer,
    messages_7d                integer,
    messages_30d               integer,
    active_day_rate_30d        numeric(6, 3),
    avg_messages_per_day_30d   numeric(8, 2),
    projects_used_30d          integer,
    files_uploaded_30d         integer,
    connectors_used_30d        integer,
    custom_assistants_used_30d integer,
    apps_used_30d              integer,
    code_tool_used             boolean,
    advanced_model_share       numeric(4, 2),
    limit_hits_30d             integer
);

-- Only the backend (direct Postgres connection) may read this; Supabase's public API cannot.
alter table seats enable row level security;
