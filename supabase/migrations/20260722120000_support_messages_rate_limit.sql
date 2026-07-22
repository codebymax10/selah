-- Rate-limit support submissions before any marketing push invites abuse.
--
-- 1) Inserts now require a session. Every real client has one — guests hold
--    genuine anonymous Supabase sessions minted at first launch — so dropping
--    the bare `anon` role only locks out scripted spam using the extractable
--    publishable key with no session at all.
-- 2) A BEFORE INSERT trigger stamps the caller's uid onto the row (so guest
--    submissions are attributable and rate-limitable) and caps each user at
--    5 messages per rolling hour.

drop policy if exists "Anyone can submit support messages" on public.support_messages;
create policy "Anyone can submit support messages"
on public.support_messages
for insert
to authenticated
with check (user_id is null or auth.uid() = user_id);

create index if not exists support_messages_user_recent_idx
  on public.support_messages (user_id, created_at desc);

create or replace function public.support_messages_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  -- Service-role inserts (dashboard/admin) have no auth uid; leave them alone.
  if auth.uid() is null then
    return new;
  end if;

  new.user_id := coalesce(new.user_id, auth.uid());

  select count(*) into recent_count
  from public.support_messages
  where user_id = auth.uid()
    and created_at > now() - interval '1 hour';

  if recent_count >= 5 then
    -- Message text is matched by the client (lib/supportEmail.ts) to show a
    -- friendly "please wait" alert; keep the token stable.
    raise exception 'support_rate_limited';
  end if;

  return new;
end;
$$;

drop trigger if exists support_messages_guard on public.support_messages;
create trigger support_messages_guard
before insert on public.support_messages
for each row execute function public.support_messages_guard();
