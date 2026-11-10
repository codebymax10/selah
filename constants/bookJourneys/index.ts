import type { StarterJourney } from '@/constants/StarterJourneys';
import { MARK_JOURNEY } from '@/constants/bookJourneys/mark';

// Book journeys: one book of the Bible read in order, one whole chapter a day,
// with Selah as the guide. The day shows the intro, then the chapter's READ row
// (it opens in the Bible reader with the marks on it; Done ticks it), then the
// wrap-up.
//
// Per day (all plain text, no markdown):
// - theme: a short title for the day (2-6 words), ideally the chapter's own
//   question or image ("Who Can Forgive Sins?").
// - hook: 10-90 chars, no quotation marks, no n:n references. Name a concrete
//   scene or the real tension in THIS chapter (morning notification). No
//   "Why..." teasers, no "The N things that...".
// - recap (Day 2 on): one sentence picking up yesterday's thread.
// - intro: 40-90 words. Who, where, and the background the chapter assumes
//   (a group, a place, the Old Testament passage it opens with). Never a
//   summary of what happens.
// - marks: 2-5 per chapter. `phrase` is a short exact phrase from the verse;
//   list each translation's wording with "|" (NLT first, then NIV, then KJV),
//   checked against all three texts. `note`: one line, up to 120 chars, no
//   quotes or n:n references. A fact a beginner couldn't know: a word, a
//   custom, a law, an Old Testament echo. A fact used in a note is not
//   repeated in the wrap-up.
// - explanation (the wrap-up): 150-250 words, blank-line paragraphs. Teach
//   the chapter's main point the way a pastor would: the Old Testament
//   background the first hearers caught, what it says about who Jesus is, and
//   at most one plain line about the reader, only where the text calls for it.
//   End by stating how the next chapter opens, worded differently each day.
//   No homework, no "try this today".
//
// Voice: a gifted pastor-teacher talking to someone new to the Bible. Warm,
// sure of the gospel, accurate, fair to the Jewish setting (the Pharisees were
// devout, not cartoons). Use the Bible's own words (Sabbath, sin, blasphemy)
// and explain each once. Mix long sentences with short ones. Never invent a
// detail; say "probably" where scholars do.
//
// Banned, because they read as machine-written:
// - fragment lists ("A voice from heaven. Four fishermen."); every sentence
//   has a verb.
// - setup-then-flip pairs ("It sounds modest. It isn't."); put a contrast in
//   one sentence with "but".
// - knocking down a claim nobody made ("They weren't being petty.").
// - stage directions: watch for, notice, look at, look again, keep an eye on,
//   listen for, did you catch.
// - saying what Mark wants you to feel, or commenting on his technique.
// - teasing ("he uses it once more, near the end"); name the thing.
// - suspense formulas: "That changes tomorrow", "watching to see what he'll
//   do", "What you haven't seen yet", "things are about to".
// - "If you've ever...", "Maybe you...", "For us today...".
// - colon reveals, "Which is exactly why", "Here's the thing", "That's the
//   point"; more than one list of three per wrap-up; big "every time, he..."
//   claims the text doesn't make.
// - the words favorite, exactly, really, just, sprint, full speed, quietly,
//   profound, radical, journey (as a metaphor); em dashes.
export const BOOK_JOURNEYS: StarterJourney[] = [MARK_JOURNEY];
