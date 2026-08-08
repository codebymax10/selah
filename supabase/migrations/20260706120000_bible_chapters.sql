-- Server-side cache of licensed api.bible chapters (NIV / NLT). Each chapter is
-- fetched from api.bible once ever, then served from this table — the Starter
-- key's 5,000 calls/month quota is shared across every user, so per-device
-- caching alone cannot protect it.
--
-- RLS is enabled with NO policies on purpose: only the bible-chapter edge
-- function (service role) reads or writes. Licensed text must never be an open
-- public endpoint.
create table if not exists public.bible_chapters (
  translation text not null,
  book_id text not null,
  chapter integer not null,
  verses jsonb not null,
  copyright text,
  fetched_at timestamptz not null default now(),
  primary key (translation, book_id, chapter)
);

alter table public.bible_chapters enable row level security;
