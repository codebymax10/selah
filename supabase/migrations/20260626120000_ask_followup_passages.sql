-- Follow-up asks now run their own verse search and surface new passages, just
-- like the parent ask. Persist those passages on the follow-up row, mirroring
-- ask_history.passages, so they survive sync and reappear across devices.
alter table public.ask_followups
  add column if not exists passages jsonb not null default '[]'::jsonb;
