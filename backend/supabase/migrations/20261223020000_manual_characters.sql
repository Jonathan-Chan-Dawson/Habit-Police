-- Manually opened cases have no sightings until a real report supplies one.
alter table public.leads
  alter column first_seen drop not null,
  alter column last_seen drop not null,
  add constraint lead_sighting_dates check (
    (first_seen is not null and last_seen is not null)
    or (first_seen is null and last_seen is null and evidence_count = 0 and distinct_days = 0)
  );

-- Visibility is independent of case and training progress.
alter table public.characters add column archived boolean not null default false;
