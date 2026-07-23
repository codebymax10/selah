-- Idempotent AI requests + honest per-attempt cost accounting.
--
-- 1) ai_request_results makes a retried AI call safe. The client retries once
--    when a request dies at the network layer (the app was backgrounded mid-ask
--    and iOS dropped the socket). Without a key, that retry is a brand-new
--    request: it charges a second guest lifetime credit and pays for a second
--    generation for one question. The client now sends a per-call request id;
--    the first attempt claims it, and the retry either receives the stored
--    answer or waits for the in-flight original instead of starting over.
--
-- 2) charge_ai_daily_cost lets the gateway bill the retries a single request
--    makes upstream. consume_ai_request_budget charges one request's cost up
--    front, but a guarded operation may call the model up to three times, so
--    the "daily cost" ceiling only ever bounded a third of the real spend.
--
-- Both tables follow the existing AI-quota design: no client policies, and the
-- SECURITY DEFINER functions are executable by the service role (edge function)
-- alone, so no client can read, forge, or reset them.

create table if not exists public.ai_request_results (
  request_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  content text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists ai_request_results_created_at_idx
  on public.ai_request_results (created_at);

alter table public.ai_request_results enable row level security;
-- No policies on purpose: only the SECURITY DEFINER functions below touch it.

-- Rows exist only to cover the window in which a client may retry a request.
-- Sweeping inside the claim keeps the table small without a scheduled job.
create or replace function public.claim_ai_request(
  p_request_id uuid,
  p_user_id uuid
)
returns table (status text, content text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.ai_request_results%rowtype;
  v_inserted integer;
begin
  if p_request_id is null or p_user_id is null then
    return query select 'invalid'::text, null::text;
    return;
  end if;

  delete from public.ai_request_results
    where created_at < now() - interval '2 hours';

  insert into public.ai_request_results (request_id, user_id)
    values (p_request_id, p_user_id)
    on conflict (request_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    return query select 'claimed'::text, null::text;
    return;
  end if;

  select * into v_row
    from public.ai_request_results
    where request_id = p_request_id
    for update;

  if v_row.request_id is null then
    -- The sweep above removed it between the insert and the read. Treat it as
    -- gone so the caller runs the request itself.
    return query select 'missing'::text, null::text;
    return;
  end if;
  if v_row.user_id <> p_user_id then
    return query select 'conflict'::text, null::text;
    return;
  end if;
  if v_row.completed_at is not null then
    return query select 'done'::text, v_row.content;
    return;
  end if;
  return query select 'in_flight'::text, null::text;
end;
$$;

-- Read-only view of a claim, used by a duplicate request while it waits for the
-- original attempt to finish.
create or replace function public.peek_ai_request(
  p_request_id uuid,
  p_user_id uuid
)
returns table (status text, content text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.ai_request_results%rowtype;
begin
  select * into v_row
    from public.ai_request_results
    where request_id = p_request_id and user_id = p_user_id;

  if v_row.request_id is null then
    return query select 'missing'::text, null::text;
    return;
  end if;
  if v_row.completed_at is not null then
    return query select 'done'::text, v_row.content;
    return;
  end if;
  return query select 'in_flight'::text, null::text;
end;
$$;

create or replace function public.finish_ai_request(
  p_request_id uuid,
  p_user_id uuid,
  p_content text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.ai_request_results
    set content = p_content, completed_at = now()
    where request_id = p_request_id
      and user_id = p_user_id
      and completed_at is null;
end;
$$;

-- A request that produced no answer releases its claim, so the client's retry
-- is a genuine new attempt rather than a replay of a failure.
create or replace function public.release_ai_request(
  p_request_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.ai_request_results
    where request_id = p_request_id
      and user_id = p_user_id
      and completed_at is null;
end;
$$;

-- Add cost units to today's persistent per-user counter after the fact, for the
-- extra upstream generations a single request had to pay for. Deliberately has
-- no limit check: the work is already done and must be counted, even when it
-- pushes the day over its ceiling (the next request is then refused).
create or replace function public.charge_ai_daily_cost(
  p_user_id uuid,
  p_cost_units integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_day date := (v_now at time zone 'utc')::date;
  v_budget public.ai_user_budgets%rowtype;
begin
  if p_user_id is null or p_cost_units < 1 or p_cost_units > 100 then
    return;
  end if;

  insert into public.ai_user_budgets (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;

  select * into v_budget
    from public.ai_user_budgets
    where user_id = p_user_id
    for update;

  if v_budget.day <> v_day then
    update public.ai_user_budgets
      set day = v_day, daily_cost_units = p_cost_units, updated_at = v_now
      where user_id = p_user_id;
  else
    update public.ai_user_budgets
      set daily_cost_units = daily_cost_units + p_cost_units, updated_at = v_now
      where user_id = p_user_id;
  end if;
end;
$$;

revoke all on table public.ai_request_results from public, anon, authenticated;
revoke all on function public.claim_ai_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.peek_ai_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.finish_ai_request(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.release_ai_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.charge_ai_daily_cost(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_ai_request(uuid, uuid) to service_role;
grant execute on function public.peek_ai_request(uuid, uuid) to service_role;
grant execute on function public.finish_ai_request(uuid, uuid, text) to service_role;
grant execute on function public.release_ai_request(uuid, uuid) to service_role;
grant execute on function public.charge_ai_daily_cost(uuid, integer) to service_role;
