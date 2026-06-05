-- In-app support inbox for Selah (feedback + problem reports).
-- Submissions are write-only from the app; you read them in the Supabase
-- dashboard (the dashboard uses the service role, which bypasses RLS).

create extension if not exists pgcrypto;

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('feedback', 'problem')),
  message text not null check (char_length(message) between 1 and 5000),
  from_email text,
  from_name text,
  app_version text,
  platform text,
  created_at timestamptz not null default now()
);

create index if not exists support_messages_created_at_idx
  on public.support_messages (created_at desc);

alter table public.support_messages enable row level security;

-- Anyone reaching the API (signed-in users and guests on the anon key) may
-- submit. There is no select/update/delete policy, so RLS blocks reading the
-- table back from the client — only the service role (dashboard) can.
drop policy if exists "Anyone can submit support messages" on public.support_messages;
create policy "Anyone can submit support messages"
on public.support_messages
for insert
to anon, authenticated
with check (true);
