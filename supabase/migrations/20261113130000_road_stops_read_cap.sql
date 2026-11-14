-- merge_road_stops: keep a stop's ticked passages within the table's 50-key
-- check. The union of the stored and incoming keys could exceed it, and one
-- row failing that check would reject the whole batch (every other stop with
-- it). The client also caps at 50, so in practice this never trims anything.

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
        then (array(select distinct x from jsonb_array_elements_text(e -> 'read') as x order by x))[1:50]
      else '{}'::text[]
    end
  from jsonb_array_elements(p_stops) as e
  where jsonb_typeof(e) = 'object'
    and jsonb_typeof(e -> 'key') = 'string'
  on conflict (user_id, stop_key) do update
  set
    -- least() skips NULLs: a known finish is never erased, the earliest wins.
    done_at = least(rs.done_at, excluded.done_at),
    read_keys = (array(
      select distinct x from unnest(rs.read_keys || excluded.read_keys) as x order by x
    ))[1:50],
    updated_at = now()
  where rs.done_at is distinct from least(rs.done_at, excluded.done_at)
     or not (excluded.read_keys <@ rs.read_keys);
end;
$$;

revoke all on function public.merge_road_stops(jsonb) from public;
grant execute on function public.merge_road_stops(jsonb) to authenticated;
