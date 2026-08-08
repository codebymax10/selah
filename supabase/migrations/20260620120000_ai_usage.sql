-- AI usage quota for anonymous (guest) sessions.
--
-- Guests run on a real Supabase anonymous session so the existing AI proxy works
-- unchanged, but they get only a small lifetime taste of each AI feature before
-- being asked to create a free account. Permanent (signed-in) users are never
-- metered here — the edge function skips the quota for them entirely.
--
-- Counts are keyed per (user, feature) and changed only through the SECURITY
-- DEFINER functions below, so a client cannot inflate or reset its own counts.
-- RLS grants read-only access so a future "N left" UI can show remaining usage.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, feature)
);

alter table public.ai_usage enable row level security;

-- Read-only for the owner; no write policies, so all writes go through the
-- SECURITY DEFINER functions below.
drop policy if exists ai_usage_select_own on public.ai_usage;
create policy ai_usage_select_own on public.ai_usage
  for select to authenticated
  using (auth.uid() = user_id);

-- Atomically check-and-increment one feature's counter for the current user.
-- Returns true if the call is within p_limit (and was counted), false if the
-- user has already reached the limit for that feature.
create or replace function public.consume_ai_quota(p_feature text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_count integer;
begin
  if v_user is null then
    return false;
  end if;

  insert into public.ai_usage (user_id, feature)
    values (v_user, p_feature)
    on conflict (user_id, feature) do nothing;

  select count into v_count
    from public.ai_usage
    where user_id = v_user and feature = p_feature
    for update;

  if v_count >= p_limit then
    return false;
  end if;

  update public.ai_usage
    set count = count + 1, updated_at = now()
    where user_id = v_user and feature = p_feature;

  return true;
end;
$$;

-- Give one credit back (best-effort), used when the downstream AI call fails so a
-- guest isn't charged for an error. Never drops below zero.
create or replace function public.release_ai_quota(p_feature text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return;
  end if;

  update public.ai_usage
    set count = greatest(count - 1, 0), updated_at = now()
    where user_id = v_user and feature = p_feature;
end;
$$;

revoke all on function public.consume_ai_quota(text, integer) from public;
revoke all on function public.release_ai_quota(text) from public;
grant execute on function public.consume_ai_quota(text, integer) to authenticated;
grant execute on function public.release_ai_quota(text) to authenticated;
