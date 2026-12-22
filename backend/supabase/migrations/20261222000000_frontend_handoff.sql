-- What the frontend asked for in its Phase 2 handoff (frontend/README.md, "Team decisions").

-- Duplicate protection for POST /reports. A retry with the same Idempotency-Key gets the stored
-- result back instead of saving the report twice.
alter table public.reports
  add column idempotency_key text check (char_length(idempotency_key) between 1 and 100),
  add column result jsonb;
create unique index reports_user_idempotency_idx on public.reports (user_id, idempotency_key)
  where idempotency_key is not null;

-- A stable picture for each character. The keys match the frontend's portraits.
alter table public.characters add column portrait_key text;
update public.characters
  set portrait_key = case kind when 'suspect' then 'later' else 'focus' end;
alter table public.characters
  alter column portrait_key set not null,
  add constraint characters_portrait_key_check check (
    (kind = 'suspect' and portrait_key in ('later', 'snooze', 'cloud', 'scroll'))
    or (kind = 'recruit' and portrait_key in ('focus', 'books', 'riff', 'strong'))
  );

-- The case timeline: one row for each visible change to a character.
create table public.case_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,
  event text not null check (
    event in ('opened', 'contained', 'closed', 'jailbreak', 'rank_up', 'mission_done')
  ),
  report_id uuid references public.reports (id) on delete set null,
  mission_id uuid references public.missions (id) on delete set null,
  result text check (result in ('worked', 'partly', 'didnt')),
  created_at timestamptz not null default clock_timestamp()
);
create index case_events_user_created_idx on public.case_events (user_id, created_at desc);

alter table public.case_events enable row level security;
revoke all on public.case_events from anon, authenticated;
grant select on public.case_events to authenticated;
create policy "read own case events" on public.case_events
  for select to authenticated using (user_id = (select auth.uid()));
