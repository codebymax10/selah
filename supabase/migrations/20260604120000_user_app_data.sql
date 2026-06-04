-- User-owned app data for Selah.
-- Supabase Auth already stores identities/sessions in auth.users. These tables
-- store the Bible app data that should follow a signed-in user across devices.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, provider)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_app_meta_data->>'provider'
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  provider text,
  onboarding_reason text check (
    onboarding_reason is null
    or onboarding_reason in ('understand', 'closer', 'habit', 'guidance', 'deeper', 'other')
  ),
  onboarding_experience text check (
    onboarding_experience is null
    or onboarding_experience in ('new', 'some', 'regularly')
  ),
  onboarding_needs text[] not null default '{}',
  custom_reason text,
  custom_need text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  bible_translation text not null default 'kjv' check (bible_translation in ('kjv', 'web')),
  notification_preference text not null default 'off' check (
    notification_preference in ('off', 'daily', 'weekly')
  ),
  reader_theme text not null default 'light' check (reader_theme in ('light', 'dark')),
  reader_font text not null default 'newsreader' check (
    reader_font in ('newsreader', 'sourceSerif', 'system')
  ),
  reader_font_size integer not null default 20 check (reader_font_size between 16 and 28),
  reader_line_spacing integer not null default 12 check (reader_line_spacing between 8 and 18),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reading_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  book_id text not null,
  chapter integer not null check (chapter > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  book_name text not null,
  chapter integer not null check (chapter > 0),
  verse integer not null check (verse > 0),
  verse_text text not null,
  color text not null,
  translation text not null,
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id),
  unique (user_id, book_id, chapter, verse, translation)
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  book_name text not null,
  chapter integer not null check (chapter > 0),
  verse integer not null check (verse > 0),
  verse_text text not null,
  note_text text not null,
  translation text not null,
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id),
  unique (user_id, book_id, chapter, verse, translation)
);

create table if not exists public.reflections (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  book_name text not null,
  chapter integer not null check (chapter > 0),
  chapter_text text not null,
  questions text[] not null default '{}',
  answers text[] not null default '{}',
  translation text not null,
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create table if not exists public.saved_insights (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  answer text not null,
  passages jsonb not null default '[]'::jsonb,
  translation text not null,
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create table if not exists public.ask_history (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  answer text not null,
  passages jsonb not null default '[]'::jsonb,
  translation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create table if not exists public.ask_followups (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  history_id uuid not null references public.ask_history(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  answer text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create index if not exists highlights_user_saved_at_idx on public.highlights (user_id, saved_at desc);
create index if not exists notes_user_saved_at_idx on public.notes (user_id, saved_at desc);
create index if not exists reflections_user_saved_at_idx on public.reflections (user_id, saved_at desc);
create index if not exists saved_insights_user_saved_at_idx on public.saved_insights (user_id, saved_at desc);
create index if not exists ask_history_user_created_at_idx on public.ask_history (user_id, created_at desc);
create index if not exists ask_followups_history_created_at_idx on public.ask_followups (history_id, created_at asc);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
before update on public.user_preferences
for each row execute function public.set_updated_at();

drop trigger if exists set_reading_progress_updated_at on public.reading_progress;
create trigger set_reading_progress_updated_at
before update on public.reading_progress
for each row execute function public.set_updated_at();

drop trigger if exists set_highlights_updated_at on public.highlights;
create trigger set_highlights_updated_at
before update on public.highlights
for each row execute function public.set_updated_at();

drop trigger if exists set_notes_updated_at on public.notes;
create trigger set_notes_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

drop trigger if exists set_reflections_updated_at on public.reflections;
create trigger set_reflections_updated_at
before update on public.reflections
for each row execute function public.set_updated_at();

drop trigger if exists set_saved_insights_updated_at on public.saved_insights;
create trigger set_saved_insights_updated_at
before update on public.saved_insights
for each row execute function public.set_updated_at();

drop trigger if exists set_ask_history_updated_at on public.ask_history;
create trigger set_ask_history_updated_at
before update on public.ask_history
for each row execute function public.set_updated_at();

drop trigger if exists set_ask_followups_updated_at on public.ask_followups;
create trigger set_ask_followups_updated_at
before update on public.ask_followups
for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.reading_progress enable row level security;
alter table public.highlights enable row level security;
alter table public.notes enable row level security;
alter table public.reflections enable row level security;
alter table public.saved_insights enable row level security;
alter table public.ask_history enable row level security;
alter table public.ask_followups enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
on public.profiles
for all
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Users manage own preferences" on public.user_preferences;
create policy "Users manage own preferences"
on public.user_preferences
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own reading progress" on public.reading_progress;
create policy "Users manage own reading progress"
on public.reading_progress
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own highlights" on public.highlights;
create policy "Users manage own highlights"
on public.highlights
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own notes" on public.notes;
create policy "Users manage own notes"
on public.notes
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own reflections" on public.reflections;
create policy "Users manage own reflections"
on public.reflections
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own saved insights" on public.saved_insights;
create policy "Users manage own saved insights"
on public.saved_insights
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own ask history" on public.ask_history;
create policy "Users manage own ask history"
on public.ask_history
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage own ask followups" on public.ask_followups;
create policy "Users manage own ask followups"
on public.ask_followups
for all
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.ask_history
    where ask_history.id = ask_followups.history_id
      and ask_history.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.ask_history
    where ask_history.id = ask_followups.history_id
      and ask_history.user_id = auth.uid()
  )
);
