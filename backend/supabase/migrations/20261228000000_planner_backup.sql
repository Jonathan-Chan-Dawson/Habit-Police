create table public.planner_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.planner_backups enable row level security;
revoke all on public.planner_backups from public, anon, authenticated;
