-- The original insert policy was `with check (true)`, which let any client
-- attach an arbitrary user_id to a support message (spoofing another user).
-- Keep guest submissions (user_id null) but require a non-null user_id to
-- match the caller's own auth uid.

drop policy if exists "Anyone can submit support messages" on public.support_messages;
create policy "Anyone can submit support messages"
on public.support_messages
for insert
to anon, authenticated
with check (user_id is null or auth.uid() = user_id);
