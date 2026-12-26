-- Keep the single active assignment in each character's original queue.
-- Approved plans are independent. Personal plans do not award character progress.
alter table public.missions
  add column plan jsonb,
  add column approval_key text,
  add column paused_at timestamptz,
  add column cancelled boolean not null default false,
  alter column character_id drop not null,
  add check (character_id is not null or plan is not null),
  drop constraint missions_minutes_check,
  add check (minutes between 0 and 240),
  add unique (user_id, approval_key);

drop index public.missions_one_open_idx;
create unique index missions_one_open_idx on public.missions (character_id)
  where status = 'open' and plan is null;
