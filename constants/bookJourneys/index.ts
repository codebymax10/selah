import type { StarterJourney } from '@/constants/StarterJourneys';
import { MARK_JOURNEY } from '@/constants/bookJourneys/mark';

// Book journeys: one book of the Bible read in order, one whole chapter a day,
// with Selah as the guide. The day shows the intro, then the chapter's READ row
// (it opens in the Bible reader with the marks on it; Done ticks it), then the
// wrap-up.
//
// Per day (all plain text, no markdown):
// - theme: a short, plain title for the day (2-6 words).
// - hook: 10-90 chars, no quotation marks, no n:n references. A concrete scene
//   from THIS chapter (Home card + morning notification).
// - recap (Day 2 on): one plain sentence about what happened yesterday.
// - intro: 40-120 words. Day 1 welcomes the reader to the plan: what the book
//   is, who wrote it, why it's a good one to read, how the days work. Later
//   days start like a friend picking up again ("Welcome back") and give the
//   one or two bits of background the chapter needs (who these people are,
//   where we are). Never a summary of what happens.
// - marks: 2-5 per chapter. `phrase` is a short exact phrase from the verse;
//   list each translation's wording with "|" (NLT first, then NIV, then KJV),
//   checked against all three texts. `note`: one line, up to 120 chars, no
//   quotes or n:n references. One simple fact a beginner couldn't know,
//   explained in everyday words (say who Elijah was, what the Sabbath is).
// - explanation (the wrap-up): 150-250 words, blank-line paragraphs. Talk
//   with the reader about what they just read: what happened in plain words,
//   the moment you'd slow down on and why it matters, then a short warm send-
//   off toward tomorrow's chapter. No homework, no "try this today".
//
// Voice: a warm friend who knows the Bible well, guiding someone who has
// never read it. First person is good ("I", "we", "the part I love most").
// Simple words, short paragraphs, and enough explanation that a total
// beginner always knows what's going on. Personal and kind, never preachy.
// Accurate and fair to the Jewish setting (the Pharisees were devout people,
// not villains). Skip scholarly references a beginner can't follow (other
// Gospels' wording, obscure prophets); mention an Old Testament link only if
// you explain it in a sentence. Never invent a detail; say "probably" where
// scholars do. Vary the wording day to day, especially the openings and the
// send-offs, so 60 days don't read like a template.
export const BOOK_JOURNEYS: StarterJourney[] = [MARK_JOURNEY];
