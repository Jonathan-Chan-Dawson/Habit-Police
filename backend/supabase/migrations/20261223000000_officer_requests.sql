-- A message that only asks a question or brings up an earlier report is kept in the history, but
-- it says nothing about today, so it must not count as a clean day.
alter table public.reports add column counts_as_day boolean not null default true;
