-- Notes can now cover a verse range (multi-verse selection in the reader),
-- mirroring highlight ranges: the row stays keyed by its start verse and
-- carries an optional inclusive end verse.

alter table public.notes
  add column if not exists verse_end integer;

alter table public.notes
  drop constraint if exists notes_verse_end_check;

alter table public.notes
  add constraint notes_verse_end_check
  check (verse_end is null or verse_end >= verse);
