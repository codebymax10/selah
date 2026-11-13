-- Reading-path special stops: the quizzes and detours a reader has finished,
-- and the detour passages ticked in the reader. Before this they lived only on
-- the device, so a new phone or a reinstall re-locked them.
--
-- Grow-only, like active_days: a stop once done stays done (earliest finish
-- wins) and ticked passages only add up. merge_road_stops unions on the server,
-- so two devices pushing at once can never drop each other's progress, and no
-- last-write-wins is needed. Chapter days themselves sync inside `journeys`.

create table if not exists public.road_stops (
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 'mark:2:quiz', 'acts:8:detour' (book + chapter only).
  stop_key text not null check (char_length(stop_key) between 1 and 64),
  done_at timestamptz,
  read_keys text[] not null default '{}' check (cardinality(read_keys) <= 50),
  updated_at timestamptz not null default now(),
  primary key (user_id, stop_key)
);

alter table public.road_stops enable row level security;

create policy "Users manage own road stops"
  on public.road_stops
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- p_stops: [{ "key": text, "doneAt": ms | null, "read": [text] }]
create or replace function public.merge_road_stops(p_stops jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_stops) <> 'array' then
    raise exception 'Road stops must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_stops) > 200 then
    raise exception 'Too many road stops' using errcode = '22023';
  end if;

  insert into public.road_stops as rs (user_id, stop_key, done_at, read_keys)
  select
    v_user_id,
    e ->> 'key',
    case
      when jsonb_typeof(e -> 'doneAt') = 'number'
        then to_timestamp((e ->> 'doneAt')::double precision / 1000)
      else null
    end,
    case
      when jsonb_typeof(e -> 'read') = 'array'
        then array(select distinct x from jsonb_array_elements_text(e -> 'read') as x order by x)
      else '{}'::text[]
    end
  from jsonb_array_elements(p_stops) as e
  where jsonb_typeof(e) = 'object'
    and jsonb_typeof(e -> 'key') = 'string'
  on conflict (user_id, stop_key) do update
  set
    -- least() skips NULLs: a known finish is never erased, the earliest wins.
    done_at = least(rs.done_at, excluded.done_at),
    read_keys = array(
      select distinct x from unnest(rs.read_keys || excluded.read_keys) as x order by x
    ),
    updated_at = now()
  where rs.done_at is distinct from least(rs.done_at, excluded.done_at)
     or not (excluded.read_keys <@ rs.read_keys);
end;
$$;

revoke all on function public.merge_road_stops(jsonb) from public;
grant execute on function public.merge_road_stops(jsonb) to authenticated;
