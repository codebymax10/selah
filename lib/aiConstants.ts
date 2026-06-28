// Client-side constants shared with the AI edge function.
//
// The AI *prompts* themselves are NOT here — they live server-side in
// `supabase/functions/openrouter-chat/operations.ts` (the client only sends
// `{operation, payload}` and the edge function builds the messages). The only
// things the client needs to agree on are the small contract values below;
// keep them in sync with what that server file emits.

// The "Explain" surface returns BOTH voices in one reply, split by this marker:
//   • a warm, personal reading (shown by default)
//   • a structured Meaning / Context / For today breakdown (the "Study view" toggle)
// `bible.tsx` splits on this marker; if it's missing it shows the whole reply as
// the reading and hides the toggle. Must match the `---STUDY---` the server emits.
export const EXPLANATION_STUDY_MARKER = '---STUDY---';

// The reflection operation returns exactly this many questions; the client
// validates the response against this count (see `lib/bibleExplain.ts`).
export const BIBLE_REFLECTION_QUESTION_COUNT = 4;
