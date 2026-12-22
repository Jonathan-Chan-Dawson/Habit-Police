-- Phase 3 missions: each character gets a short plan, one mission is open at a time, and a
-- mission can be timed.

alter table public.missions
  drop constraint missions_status_check,
  add constraint missions_status_check check (status in ('queued', 'open', 'done')),
  add column minutes smallint not null default 5 check (minutes between 1 and 60),
  -- When the user pressed start. The app works out the remaining time from it.
  add column started_at timestamptz,
  -- The user's local calendar day, like reports.report_date. Null for missions finished before
  -- this column existed, which therefore do not count towards a case.
  add column finished_on date;

-- Two results sent at once must never leave a character with two open missions.
create unique index missions_one_open_idx on public.missions (character_id)
  where status = 'open';
