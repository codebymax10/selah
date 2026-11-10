import type { StarterJourney } from '@/constants/StarterJourneys';
import { ACTS_JOURNEY } from '@/constants/bookJourneys/acts';
import { MARK_JOURNEY } from '@/constants/bookJourneys/mark';
import { PHILIPPIANS_JOURNEY } from '@/constants/bookJourneys/philippians';

// Book journeys: one book of the Bible read in order, one whole chapter a day,
// with Selah as the guide. The day shows the intro, then the chapter's READ row
// (it opens in the Bible reader with the marks on it; Done ticks it), then the
// wrap-up.
//
// Per day (all plain text, no markdown):
// - theme: a short, plain title for the day (2-6 words).
// - hook: 10-90 chars, no quotation marks, no n:n references. A concrete scene
//   from THIS chapter (Home card + morning notification).
// - intro: 40-90 words. Day 1 welcomes the reader to the journey: what the
//   book is, who wrote it, how the days work. Later days pick up like a
//   friend (vary the greeting, or skip it) and give the one or two bits of
//   background the chapter needs (who these people are, where we are). Never
//   a summary of what happens.
// - marks: 2-5 per chapter. `phrase` is a short exact phrase from the verse;
//   list each translation's wording with "|" (NLT first, then NIV, then KJV),
//   checked against all three texts. `note`: one line, up to 120 chars, no
//   quotes or n:n references. One simple fact a beginner couldn't know,
//   explained in everyday words (say who Elijah was, what the Sabbath is).
// - explanation (the wrap-up): 100-150 words, blank-line paragraphs. NEVER
//   retell the chapter; they read it a minute ago. Do three things: (1) the
//   one thing they'd probably miss, background or an insight that makes the
//   chapter click; (2) the road's thread when it shows up (the secret, Peter,
//   "who is this?"); (3) one closing line about tomorrow. No homework, no
//   "what about you", no life lesson.
//
// Voice (approved Nov 10): an older mentor who is also a good teacher,
// reading the Bible with you. Smooth, flowing, full sentences that are a
// pleasure to read; calm and kind; always clear about what happened and why
// it matters. "I" and "we" are fine ("the moment worth slowing down on").
// REJECTED: choppy dramatic one-liners ("Well." "Not yet."), clever writerly
// lines, rhetorical-question chains, made-up personal memories, stock church
// words (encounter, lean in, unpack, season, "a powerful reminder"), and any
// wrap-up that summarises the chapter. Personal and kind, never preachy.
// Accurate and fair to the Jewish setting (the Pharisees were devout people,
// not villains). Skip scholarly references a beginner can't follow (other
// Gospels' wording, obscure prophets); mention an Old Testament link only if
// you explain it in a sentence. Never invent a detail; say "probably" where
// scholars do. Vary the wording day to day, especially the openings and the
// send-offs, so 60 days don't read like a template.
// A book joins the catalogue once its first day is written.
export const BOOK_JOURNEYS: StarterJourney[] = [MARK_JOURNEY, ACTS_JOURNEY, PHILIPPIANS_JOURNEY].filter(j => j.days.length > 0);
