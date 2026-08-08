-- Cross-device deletion tombstones.
--
-- Deletes used to live only in the deleting device's local "pending delete"
-- queue, which was erased once that device's sync committed. With no server-side
-- record of the deletion, a second device (or a backgrounded session) still
-- holding a stale local copy would re-upload the removed item on its next sync,
-- and it would resurrect on every device. "Clear all" was the worst case: a
-- single stale device could undo the entire wipe.
--
-- This table is the durable, account-scoped record of what was deleted. Every
-- device fetches it on each sync and applies the deletions to BOTH its local
-- copy and the freshly-fetched remote before merging, so a stale device can no
-- longer resurrect a removed item.
--
-- Rows are keyed by the client's stable deletion id, so repeated deletes of the
-- same item (and the constant-id "clear all" markers) upsert in place rather
-- than pile up. The payload carries the original PendingRemoteDelete, including
-- the "deleted-before" timestamp that still lets a later, legitimate re-creation
-- of the same item survive. Tombstones are intentionally kept indefinitely:
-- pruning them would let a device that has been offline longer than the prune
-- window resurrect an item, which is exactly the bug this prevents.

create table if not exists public.sync_tombstones (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  kind text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.sync_tombstones enable row level security;

drop policy if exists "Users manage own sync tombstones" on public.sync_tombstones;
create policy "Users manage own sync tombstones"
  on public.sync_tombstones
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
