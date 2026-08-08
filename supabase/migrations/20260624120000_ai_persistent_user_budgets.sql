-- Persistent per-user AI rate and cost controls for both anonymous and
-- permanent accounts. One row per auth user avoids unbounded minute-window row
-- growth while remaining atomic across Edge Function isolates.

create table if not exists public.ai_user_budgets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  minute_started_at timestamptz not null default date_trunc('minute', now()),
  minute_request_count integer not null default 0 check (minute_request_count >= 0),
  day date not null default (now() at time zone 'utc')::date,
  daily_cost_units integer not null default 0 check (daily_cost_units >= 0),
  updated_at timestamptz not null default now()
);

alter table public.ai_user_budgets enable row level security;
-- No client policies. Only the service-role-only function below can read or
-- mutate these controls.

create or replace function public.consume_ai_request_budget(
  p_user_id uuid,
  p_feature text,
  p_is_anonymous boolean,
  p_guest_lifetime_limit integer,
  p_cost_units integer,
  p_minute_request_limit integer,
  p_daily_cost_limit integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_minute timestamptz := date_trunc('minute', v_now);
  v_day date := (v_now at time zone 'utc')::date;
  v_budget public.ai_user_budgets%rowtype;
  v_guest_count integer;
begin
  if p_user_id is null
    or p_feature not in ('ask', 'explanation', 'journey', 'journey_day', 'extra', 'search')
    or p_cost_units < 1
    or p_cost_units > 20
    or p_minute_request_limit < 1
    or p_daily_cost_limit < 1
  then
    return 'invalid';
  end if;

  if p_is_anonymous then
    if p_guest_lifetime_limit < 1 then
      return 'invalid';
    end if;

    insert into public.ai_usage (user_id, feature)
      values (p_user_id, p_feature)
      on conflict (user_id, feature) do nothing;

    select count into v_guest_count
      from public.ai_usage
      where user_id = p_user_id and feature = p_feature
      for update;

    if v_guest_count >= p_guest_lifetime_limit then
      return 'guest_limit';
    end if;
  end if;

  insert into public.ai_user_budgets (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;

  select * into v_budget
    from public.ai_user_budgets
    where user_id = p_user_id
    for update;

  if v_budget.minute_started_at < v_minute then
    v_budget.minute_started_at := v_minute;
    v_budget.minute_request_count := 0;
  end if;
  if v_budget.day <> v_day then
    v_budget.day := v_day;
    v_budget.daily_cost_units := 0;
  end if;

  if v_budget.minute_request_count >= p_minute_request_limit then
    return 'rate_limit';
  end if;
  if v_budget.daily_cost_units + p_cost_units > p_daily_cost_limit then
    return 'daily_limit';
  end if;

  update public.ai_user_budgets
    set minute_started_at = v_budget.minute_started_at,
        minute_request_count = v_budget.minute_request_count + 1,
        day = v_budget.day,
        daily_cost_units = v_budget.daily_cost_units + p_cost_units,
        updated_at = v_now
    where user_id = p_user_id;

  if p_is_anonymous then
    update public.ai_usage
      set count = count + 1, updated_at = v_now
      where user_id = p_user_id and feature = p_feature;
  end if;

  return 'allowed';
end;
$$;

revoke all on table public.ai_user_budgets from public, anon, authenticated;
revoke all on function public.consume_ai_request_budget(uuid, text, boolean, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_ai_request_budget(uuid, text, boolean, integer, integer, integer, integer)
  to service_role;
