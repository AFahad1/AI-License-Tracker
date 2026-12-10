-- Every action taken on a seat (nudge, disable, restore, keep), newest last.
-- The seats table stays exactly as imported; each seat's current Action and
-- Action date come from its latest row here. No foreign key to seats, so a
-- CSV re-import (truncate + copy) never wipes the action history.

create table if not exists seat_actions (
  id            bigint generated always as identity primary key,
  seat_id       text        not null,
  action        text        not null check (action in ('nudged', 'disabled', 'restored', 'kept')),
  acted_at      timestamptz not null default now(),
  acted_by      text        not null default 'Maya',  -- 'Maya' or 'System' (automatic after a nudge)
  due_on        date,                                  -- nudges only: when the seat is disabled if still unused
  email_to      text,
  email_subject text,
  email_body    text,
  note          text
);

create index if not exists seat_actions_seat_latest on seat_actions (seat_id, acted_at desc, id desc);

-- Same lock-down as seats: no public REST access; only the backend's direct connection reads it.
alter table seat_actions enable row level security;
