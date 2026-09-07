-- Upstream api.bible fetch ceiling for the bible-chapter function.
--
-- Every chapter is cached forever in bible_chapters, so a real reader causes an
-- upstream call only on a cache miss. But the Starter key allows 5,000 calls a
-- MONTH shared by all users, any valid session (anonymous included) can call
-- the function, and anonymous sessions are free to mint — so one script walking
-- uncached chapters could exhaust the month in minutes and break NIV/NLT for
-- everyone. Counts apply to upstream fetches only (cache hits stay free).
--
-- Same shape as ai_global_usage: touched only through a SECURITY DEFINER
-- function the service role calls; clients have no access.

create table if not exists public.chapter_fetch_usage (
  user_id uuid not null,
  day date not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.chapter_fetch_global_usage (
  day date not null primary key,
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.chapter_fetch_usage enable row level security;
alter table public.chapter_fetch_global_usage enable row level security;

-- Atomically counts one upstream fetch against both the caller's daily cap and
-- the global daily cap. Returns 'ok' when counted, 'user' or 'global' when the
-- respective cap is already reached (nothing is counted then).
create or replace function public.consume_chapter_fetch_quota(
  p_user_id uuid,
  p_day date,
  p_user_limit integer,
  p_global_limit integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_count integer;
  v_global_count integer;
begin
  insert into public.chapter_fetch_global_usage (day)
    values (p_day)
    on conflict (day) do nothing;
  insert into public.chapter_fetch_usage (user_id, day)
    values (p_user_id, p_day)
    on conflict (user_id, day) do nothing;

  select count into v_global_count
    from public.chapter_fetch_global_usage
    where day = p_day
    for update;
  if v_global_count >= p_global_limit then
    return 'global';
  end if;

  select count into v_user_count
    from public.chapter_fetch_usage
    where user_id = p_user_id and day = p_day
    for update;
  if v_user_count >= p_user_limit then
    return 'user';
  end if;

  update public.chapter_fetch_global_usage
    set count = count + 1, updated_at = now()
    where day = p_day;
  update public.chapter_fetch_usage
    set count = count + 1, updated_at = now()
    where user_id = p_user_id and day = p_day;

  -- Keep the per-user table small; a week of history is plenty for support.
  delete from public.chapter_fetch_usage where day < p_day - 7;

  return 'ok';
end;
$$;

revoke all on function public.consume_chapter_fetch_quota(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_chapter_fetch_quota(uuid, date, integer, integer) to service_role;
