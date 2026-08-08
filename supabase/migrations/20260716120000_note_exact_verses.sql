-- Preserve the exact verse numbers for notes created from noncontiguous reader
-- selections. verse/verse_end remain for identity, ordering, and compatibility
-- with older clients; verse_numbers carries gaps such as {1,3}.

alter table public.notes
  add column if not exists verse_numbers integer[];

alter table public.notes
  drop constraint if exists notes_verse_numbers_check;

alter table public.notes
  add constraint notes_verse_numbers_check
  check (
    verse_numbers is null
    or (
      cardinality(verse_numbers) > 0
      and verse_numbers[1] = verse
      and (
        (verse_end is null and cardinality(verse_numbers) = 1)
        or verse_numbers[cardinality(verse_numbers)] = verse_end
      )
    )
  );
