-- Cloud-backed activity streak.
--
-- The "active day" log (each calendar day the app was opened) used to live only
-- in device-local storage, so a streak vanished on a new device or a reinstall.
-- Storing it as a grow-only set of (user, day) rows lets the streak follow the
-- account: every sync unions the local and remote day sets, so no day is lost
-- and merging is inherently conflict-free (no last-write-wins needed).

create table if not exists public.active_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.active_days enable row level security;

create policy "Users manage own active days"
  on public.active_days
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
