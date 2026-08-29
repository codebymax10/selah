-- Paragraph / heading structure parsed from api.bible alongside the verses
-- (see bible-chapter/parse.ts ChapterBlock). Null on rows cached before this
-- existed; the edge function treats null as a miss and re-fetches once.
alter table public.bible_chapters add column if not exists blocks jsonb;
