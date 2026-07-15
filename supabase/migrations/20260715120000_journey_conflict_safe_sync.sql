-- Commit a journey JSON document only when its embedded client revision is not
-- older than the stored document. The row is locked for the comparison so two
-- devices cannot both read the same version and blindly overwrite one another.
-- The client merges a rejected document and retries with a newer revision.
create or replace function public.sync_journey_state(p_state jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_current jsonb;
  v_incoming_revision numeric;
  v_current_revision numeric;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_state) <> 'object' then
    raise exception 'Journey state must be a JSON object' using errcode = '22023';
  end if;

  begin
    v_incoming_revision := coalesce((p_state ->> 'updatedAt')::numeric, 0);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Journey updatedAt must be numeric' using errcode = '22023';
  end;

  insert into public.journeys (user_id, state)
  values (v_user_id, p_state)
  on conflict (user_id) do nothing;

  select state
  into v_current
  from public.journeys
  where user_id = v_user_id
  for update;

  begin
    v_current_revision := coalesce((v_current ->> 'updatedAt')::numeric, 0);
  exception when invalid_text_representation or numeric_value_out_of_range then
    v_current_revision := 0;
  end;

  if v_incoming_revision >= v_current_revision then
    update public.journeys
    set state = p_state
    where user_id = v_user_id;
    return p_state;
  end if;

  return v_current;
end;
$$;

revoke all on function public.sync_journey_state(jsonb) from public;
grant execute on function public.sync_journey_state(jsonb) to authenticated;
