-- Preserve zero as a real mood rating. NULL means the detective skipped it.
alter table reports alter column mood drop not null;
