-- reader_layout was added NOT NULL DEFAULT 'verses' (Aug 28) one day before the
-- app's own default became 'paragraph'. Every preferences row that existed
-- before the Layout toggle shipped (build 24, Sep 5) therefore carried a
-- 'verses' the reader never chose, and hydration wrote it over the client's
-- paragraph default on every sync — old signed-in users were silently forced
-- back to verse-per-line.
--
-- NULL now means "never chosen" (the app default applies); a stored value is
-- always an explicit choice the app pushed.
--
-- Every existing 'verses' is reset, not just rows older than the toggle: the
-- updated_at trigger bumps on EVERY upsert, and clients that predate the
-- toggle (all Android Play users until the next release) keep syncing — their
-- rows carry the same unchosen 'verses' with a fresh timestamp. The cost is
-- that a reader who explicitly picked Verses in the two days since build 24
-- sees the paragraph default once and picks it again; the client pushes its
-- local layout on the next sync, so that choice then sticks.
alter table public.user_preferences
  alter column reader_layout drop not null,
  alter column reader_layout set default null;

update public.user_preferences
  set reader_layout = null
  where reader_layout = 'verses';
