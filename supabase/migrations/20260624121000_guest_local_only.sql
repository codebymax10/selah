-- Guest sessions retain a Supabase auth identity for server-side AI quotas, but
-- their profile, preferences, reading data, library, asks, and journeys are
-- device-local. Clean up rows written by older app versions without deleting the
-- anonymous user or its ai_usage counters.

-- Do not create cloud profile/preference rows for new anonymous users. When an
-- anonymous identity is upgraded, the authenticated client upserts these rows
-- from its device-local data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_anonymous = true then
    return new;
  end if;

  insert into public.profiles (id, display_name, provider)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_app_meta_data->>'provider'
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- One-time cleanup for every anonymous identity created by older app versions,
-- including abandoned guest accounts that may never open the updated client.
delete from public.journeys
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.ask_history
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.saved_insights
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.reflections
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.notes
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.highlights
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.reading_progress
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.user_preferences
where user_id in (select id from auth.users where is_anonymous = true);

delete from public.profiles
where id in (select id from auth.users where is_anonymous = true);

update auth.users
set raw_user_meta_data =
  coalesce(raw_user_meta_data, '{}'::jsonb) - 'full_name' - 'name'
where is_anonymous = true;

create or replace function public.purge_anonymous_user_app_data()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists (
    select 1
    from auth.users
    where id = v_user_id
      and is_anonymous = true
  ) then
    raise exception 'Only an anonymous user may purge guest app data'
      using errcode = '42501';
  end if;

  delete from public.journeys where user_id = v_user_id;
  delete from public.ask_history where user_id = v_user_id;
  delete from public.saved_insights where user_id = v_user_id;
  delete from public.reflections where user_id = v_user_id;
  delete from public.notes where user_id = v_user_id;
  delete from public.highlights where user_id = v_user_id;
  delete from public.reading_progress where user_id = v_user_id;
  delete from public.user_preferences where user_id = v_user_id;
  delete from public.profiles where id = v_user_id;

  -- Older clients could mirror a guest-edited display name into auth metadata.
  -- Clear only those optional personal fields while retaining the anonymous
  -- identity and its quota counters.
  update auth.users
  set raw_user_meta_data =
    coalesce(raw_user_meta_data, '{}'::jsonb) - 'full_name' - 'name'
  where id = v_user_id
    and is_anonymous = true;
end;
$$;

revoke all on function public.purge_anonymous_user_app_data() from public;
grant execute on function public.purge_anonymous_user_app_data() to authenticated;
