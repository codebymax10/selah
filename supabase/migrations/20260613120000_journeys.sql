-- Personalized reading journeys for Selah.
-- One row per user holding the whole JourneyState (active journey + history) as
-- a JSONB blob, mirroring the single-row pattern used by reading_progress. The
-- client resolves conflicts by last-write-wins on the embedded updatedAt, so the
-- server is a simple durable mirror rather than a merge authority.

create table if not exists public.journeys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_journeys_updated_at on public.journeys;
create trigger set_journeys_updated_at
before update on public.journeys
for each row execute function public.set_updated_at();

alter table public.journeys enable row level security;

drop policy if exists "Users manage own journeys" on public.journeys;
create policy "Users manage own journeys"
on public.journeys
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
