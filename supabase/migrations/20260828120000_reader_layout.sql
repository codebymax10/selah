-- Reader layout preference: 'verses' (one verse per line) or 'paragraph'
-- (verses flow together as prose). Mirrors the local reader settings.
alter table public.user_preferences
  add column if not exists reader_layout text not null default 'verses'
  check (reader_layout in ('verses', 'paragraph'));
