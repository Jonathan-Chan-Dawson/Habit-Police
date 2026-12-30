-- Optional display copy only. Existing profiles fall back to the habit name.
alter table public.characters add column check_in_label varchar(12)
  check (check_in_label is null or kind = 'suspect');
