import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { searchVerses, type SearchResult } from '@/lib/bibleSearch';
import { callOpenRouterProxy, ensureGuestHasQuota, GuestLimitError } from '@/lib/openRouterProxy';
import type { ExperienceLevel } from '@/lib/useOnboardingProfile';

// Shown when a question doesn't connect to Scripture — usually because it's
// off-topic ("how do I make a pizza"). Thrown (not returned) so it surfaces as a
// gentle prompt to rephrase and is never saved into the reader's library.
const OFF_TOPIC_MESSAGE =
  "I can only help with the Bible, faith, and prayer. Try a topic like hope or forgiveness, or something on your heart.";

export type AskPassage = SearchResult;

// The proxy's bible_ask operation accepts a strict passage shape and rejects any
// extra key. Our AskPassage (SearchResult) also carries bookId, which the server
// schema does not allow — so map down to exactly the fields it expects.
function toProxyPassages(passages: AskPassage[]) {
  return passages.map(p => ({
    bookName: p.bookName,
    chapter: p.chapter,
    verse: p.verse,
    text: p.text,
    relevanceNote: p.relevanceNote,
  }));
}

export type AskAnswerResult = {
  question: string;
  answer: string;
  passages: AskPassage[];
  translation: Translation;
};

export type AskFollowUpResult = {
  answer: string;
  // Verses the follow-up surfaced that weren't already in the thread.
  passages: AskPassage[];
};

const passageKey = (p: AskPassage) => `${p.bookId}-${p.chapter}-${p.verse}`;

export async function askBibleQuestion(
  question: string,
  translation: Translation,
  experience?: ExperienceLevel | null,
  readerName?: string | null,
): Promise<AskAnswerResult> {
  const trimmed = question.trim();
  if (!trimmed) throw new Error('Ask a Bible question first');
  assertAiInputAllowed(trimmed);
  // Guard before the (uncapped) verse search so an out-of-quota guest gets the
  // pop-up instantly, with no search round-trip first.
  ensureGuestHasQuota('ask');

  const passages = await searchVerses(trimmed, translation);
  // No passage mapped to the question → treat as off-topic and redirect gently
  // (thrown, so it isn't saved) instead of spending an answer call on it.
  if (passages.length === 0) throw new Error(OFF_TOPIC_MESSAGE);

  const answer = await callOpenRouterProxy('bible_ask', {
    question: trimmed,
    translation,
    passages: toProxyPassages(passages),
    experience,
    readerName,
  }, 'Ask request failed');

  return { question: trimmed, answer, passages, translation };
}

export async function askBibleFollowUp({
  originalQuestion,
  previousAnswer,
  passages,
  followUpQuestion,
  translation,
  experience,
  readerName,
}: {
  originalQuestion: string;
  previousAnswer: string;
  passages: AskPassage[];
  followUpQuestion: string;
  translation: Translation;
  experience?: ExperienceLevel | null;
  readerName?: string | null;
}): Promise<AskFollowUpResult> {
  const trimmed = followUpQuestion.trim();
  if (!trimmed) throw new Error('Ask a follow-up first');
  assertAiInputAllowed(trimmed);

  // A follow-up can wander past the verses the first search surfaced, so search
  // again and fold in anything genuinely new — this is what stops the thread from
  // answering everything out of the original handful of passages. Unlike the first
  // ask, an empty/declined search here is NOT off-topic: a clarifying follow-up
  // ("what do you mean?") simply leans on the verses already in hand.
  let newPassages: AskPassage[] = [];
  try {
    const found = await searchVerses(trimmed, translation);
    const seen = new Set(passages.map(passageKey));
    newPassages = found.filter(p => !seen.has(passageKey(p)));
  } catch (e) {
    // Out of quota must still surface (its upsell modal is already up); but an
    // otherwise-flaky search shouldn't sink a follow-up we can still answer.
    if (e instanceof GuestLimitError) throw e;
    newPassages = [];
  }

  // Ground the reply in the whole conversation's Scripture, this turn's new
  // verses first. Capped to the server's per-call passage limit (8); across a long
  // thread that keeps every new verse plus the earliest (original) passages.
  const grounding = [...newPassages, ...passages].slice(0, 8);

  const answer = await callOpenRouterProxy('bible_ask_followup', {
    originalQuestion,
    previousAnswer,
    followUpQuestion: trimmed,
    translation,
    passages: toProxyPassages(grounding),
    experience,
    readerName,
  }, 'Follow-up request failed');

  return { answer, passages: newPassages };
}
