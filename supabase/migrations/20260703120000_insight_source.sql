-- Saved insights can now come from two places: the Ask tab (question + answer)
-- and the Bible reader's Explain sheet (passage explanation). `source`
-- distinguishes them so the Library can present Explanations as their own
-- category. Null means 'ask' (all pre-existing rows).
alter table public.saved_insights add column if not exists source text;

-- Ask-anything follow-ups exchanged on the explanation sheet, saved with the
-- explanation so it reopens with its conversation ([{role, content}, ...]).
alter table public.saved_insights add column if not exists chat jsonb;
