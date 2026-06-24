-- Highlight ranges are already represented by the client and sync layer. Keep
-- the remote schema capable of preserving the inclusive end verse during guest
-- account migration and normal cross-device synchronization.

alter table public.highlights
  add column if not exists verse_end integer;

alter table public.highlights
  drop constraint if exists highlights_verse_end_check;

alter table public.highlights
  add constraint highlights_verse_end_check
  check (verse_end is null or verse_end >= verse);
