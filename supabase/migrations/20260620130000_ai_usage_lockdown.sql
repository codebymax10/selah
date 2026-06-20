-- Lock down the AI-quota functions so only the edge function (service role) can
-- change a guest's counters.
--
-- The first migration (20260620120000) granted EXECUTE to the `authenticated`
-- role, which also covers anonymous (guest) users — so a guest could call
-- release_ai_quota() directly from the client and reset their own free-usage
-- count to zero, bypassing the limit. Here we drop those grants and re-create the
-- functions to take the user id explicitly, callable only by the service role.
--
-- Clients keep READ-only access to their own counts via the existing
-- ai_usage_select_own RLS policy (for the "N left" UI) — only writes are locked.

drop function if exists public.consume_ai_quota(text, integer);
drop function if exists public.release_ai_quota(text);

create or replace function public.consume_ai_quota(p_user_id uuid, p_feature text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_user_id is null then
    return false;
  end if;

  insert into public.ai_usage (user_id, feature)
    values (p_user_id, p_feature)
    on conflict (user_id, feature) do nothing;

  select count into v_count
    from public.ai_usage
    where user_id = p_user_id and feature = p_feature
    for update;

  if v_count >= p_limit then
    return false;
  end if;

  update public.ai_usage
    set count = count + 1, updated_at = now()
    where user_id = p_user_id and feature = p_feature;

  return true;
end;
$$;

create or replace function public.release_ai_quota(p_user_id uuid, p_feature text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    return;
  end if;

  update public.ai_usage
    set count = greatest(count - 1, 0), updated_at = now()
    where user_id = p_user_id and feature = p_feature;
end;
$$;

-- Only the edge function (service role) may change counts.
revoke all on function public.consume_ai_quota(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.release_ai_quota(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text, integer) to service_role;
grant execute on function public.release_ai_quota(uuid, text) to service_role;
