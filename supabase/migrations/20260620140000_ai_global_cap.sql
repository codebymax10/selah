-- Global daily AI-call ceiling.
--
-- The per-user guest quota (ai_usage) can be reset by abandoning an anonymous
-- session and creating a fresh one, and the edge function's in-memory rate limit
-- is per-isolate (not shared across instances). Neither bounds TOTAL spend on
-- the shared OpenRouter key. This adds an identity-independent backstop: a hard
-- ceiling on the number of upstream AI calls per UTC day across ALL users. It is
-- set well above normal traffic, so it only trips on abuse or a runaway loop.
--
-- Mirrors the ai_usage design: the counter is changed only through a SECURITY
-- DEFINER function callable by the service role (edge function) alone, so no
-- client can read, reset, or inflate it.

create table if not exists public.ai_global_usage (
  day date not null primary key,
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.ai_global_usage enable row level security;
-- No policies on purpose: the table is touched only by the SECURITY DEFINER
-- function below (service role). Clients have no read or write access.

-- Atomically check-and-increment the current day's global counter. Returns true
-- if the call is within p_limit (and was counted), false once the day is capped.
create or replace function public.consume_global_ai_quota(p_day date, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.ai_global_usage (day)
    values (p_day)
    on conflict (day) do nothing;

  select count into v_count
    from public.ai_global_usage
    where day = p_day
    for update;

  if v_count >= p_limit then
    return false;
  end if;

  update public.ai_global_usage
    set count = count + 1, updated_at = now()
    where day = p_day;

  return true;
end;
$$;

-- Give one global credit back (best-effort) when the downstream AI call fails,
-- so a failed request doesn't permanently eat from the daily ceiling.
create or replace function public.release_global_ai_quota(p_day date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.ai_global_usage
    set count = greatest(count - 1, 0), updated_at = now()
    where day = p_day;
end;
$$;

-- Only the edge function (service role) may touch the global counter.
revoke all on function public.consume_global_ai_quota(date, integer) from public, anon, authenticated;
revoke all on function public.release_global_ai_quota(date) from public, anon, authenticated;
grant execute on function public.consume_global_ai_quota(date, integer) to service_role;
grant execute on function public.release_global_ai_quota(date) to service_role;
