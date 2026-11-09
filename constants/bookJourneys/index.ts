import type { StarterJourney } from '@/constants/StarterJourneys';
import { MARK_JOURNEY } from '@/constants/bookJourneys/mark';

// Book journeys: one book of the Bible read in order, one whole chapter a day,
// with Selah as the guide. The day shows the intro, then the chapter's READ row
// (it opens in the Bible reader with the marks on it; Done ticks it), then the
// wrap-up.
//
// Per day (all plain text, no markdown):
// - theme: a short title for the day (2-6 words).
// - hook: 10-90 chars, no quotation marks, no n:n references. The real tension
//   in THIS chapter, said as a question or a promise (morning notification).
// - recap (Day 2 on): one sentence picking up yesterday's thread.
// - intro: 40-110 words. Who, where, and one thing to watch for. Never a summary.
// - marks: 2-4 per chapter. `phrase` is a short exact phrase from the verse;
//   list each translation's wording with "|" (NLT first, then NIV, then KJV).
//   `note`: one line, up to 120 chars, no quotes or n:n references. A fact a
//   beginner couldn't know: a word, a custom, a place, a link to another scene.
// - explanation (the wrap-up): 120-260 words, blank-line paragraphs. What just
//   happened, the ONE concrete thing worth understanding, one honest line about
//   the reader, then end where the story leaves off: the real tension the next
//   chapter picks up. No homework, no "try this today", no sermon.
//
// Voice: a warm, well-read friend talking to someone who has never read the
// Bible. Short sentences, everyday words, real facts. Never invent a detail;
// say "probably" where scholars do.
export const BOOK_JOURNEYS: StarterJourney[] = [MARK_JOURNEY];
