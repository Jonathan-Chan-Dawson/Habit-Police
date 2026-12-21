create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null,
  mood smallint not null check (mood between 0 and 5),
  response_type text not null
    check (response_type in ('reply_only', 'evidence_added', 'mission_update')),
  ai_reply text not null,
  -- The user's local calendar day, which is what "different days" is counted in.
  report_date date not null,
  safety_flag boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index reports_user_created_idx on public.reports (user_id, created_at desc);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_key text not null,
  label text not null,
  kind text not null check (kind in ('bad', 'good')),
  evidence_count integer not null default 0,
  distinct_days integer not null default 0,
  first_seen date not null,
  last_seen date not null,
  status text not null default 'tracking'
    check (status in ('tracking', 'ready', 'promoted', 'dismissed')),
  dismissed_at timestamptz,
  unique (user_id, habit_key, kind)
);

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  report_id uuid not null references public.reports (id) on delete cascade,
  quote text not null,
  note text,
  created_at timestamptz not null default clock_timestamp(),
  unique (lead_id, report_id)
);
create index evidence_report_idx on public.evidence (report_id);

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lead_id uuid not null unique references public.leads (id) on delete cascade,
  kind text not null check (kind in ('suspect', 'recruit')),
  name text not null,
  title text not null,
  description text not null,
  triggers text[] not null default '{}',
  status text not null,
  rank text check (rank in ('recruit', 'private', 'corporal', 'sergeant')),
  streak integer not null default 0,
  clean_days integer not null default 0,
  created_at timestamptz not null default clock_timestamp(),
  check (
    (kind = 'suspect' and rank is null
      and status in ('investigating', 'contained', 'closed', 'jailbreak'))
    or (kind = 'recruit' and rank is not null and status = 'active')
  )
);
create index characters_user_kind_idx on public.characters (user_id, kind);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,
  text text not null,
  status text not null default 'open' check (status in ('open', 'done')),
  result text check (result in ('worked', 'partly', 'didnt')),
  created_at timestamptz not null default clock_timestamp()
);
create index missions_character_idx on public.missions (character_id);
create index missions_user_idx on public.missions (user_id);

-- Clients holding the public Supabase key may read their own rows and write nothing.
-- All writes go through the backend, so rules such as rank cannot be bypassed.
alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.evidence enable row level security;
alter table public.characters enable row level security;
alter table public.missions enable row level security;

revoke all on public.reports, public.leads, public.evidence, public.characters, public.missions
  from anon, authenticated;
grant select on public.reports, public.leads, public.evidence, public.characters, public.missions
  to authenticated;

create policy "read own reports" on public.reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own leads" on public.leads
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own evidence" on public.evidence
  for select to authenticated using (
    exists (select 1 from public.leads l
            where l.id = evidence.lead_id and l.user_id = (select auth.uid()))
  );
create policy "read own characters" on public.characters
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own missions" on public.missions
  for select to authenticated using (user_id = (select auth.uid()));
