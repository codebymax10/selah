import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import type { SearchResult } from '@/lib/bibleSearch';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';

// Shown when a question doesn't connect to Scripture — usually because it's
// off-topic ("how do I make a pizza"). Thrown (not returned) so it surfaces as a
// gentle prompt to rephrase and is never saved into the reader's library.
const OFF_TOPIC_MESSAGE =
  "I can only help with the Bible, faith, and prayer. Try a topic like hope or forgiveness, or something on your heart.";

export type AskPassage = SearchResult;

// Send canonical coordinates alongside the display data. The gateway treats
// all client text as untrusted and re-fetches this verse before prompting.
function toProxyPassages(passages: AskPassage[]) {
  return passages.map(p => ({
    bookId: p.bookId,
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

// Ask runs in one trip: the server finds the verses, looks them up in the
// reader's translation, and answers, then returns {answer, passages} — or
// {offTopic: true} when the question maps to no verse.
type AskTrip = { answer: string; passages: AskPassage[] } | { offTopic: true };

function isOffTopic(content: string): boolean {
  try {
    return (JSON.parse(content) as { offTopic?: unknown }).offTopic === true;
  } catch {
    return false;
  }
}

function parseAskTrip(content: string, errorLabel: string): AskTrip {
  let parsed: { answer?: unknown; passages?: unknown; offTopic?: unknown };
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`${errorLabel}: Could not read the answer - please try again`);
  }
  if (parsed.offTopic === true) return { offTopic: true };
  const answer = typeof parsed.answer === 'string' ? parsed.answer.trim() : '';
  if (!answer || !Array.isArray(parsed.passages)) {
    throw new Error(`${errorLabel}: Could not read the answer - please try again`);
  }
  const passages = parsed.passages.flatMap((value): AskPassage[] => {
    const p = value as Partial<AskPassage> | null;
    if (
      !p ||
      typeof p.bookId !== 'string' ||
      !Number.isInteger(p.chapter) ||
      !Number.isInteger(p.verse) ||
      typeof p.text !== 'string' ||
      typeof p.relevanceNote !== 'string'
    ) {
      return [];
    }
    const book = BIBLE_BOOKS.find(b => b.id === p.bookId);
    if (!book) return [];
    return [{
      bookId: book.id,
      bookName: book.name,
      chapter: p.chapter as number,
      verse: p.verse as number,
      text: p.text,
      relevanceNote: p.relevanceNote,
    }];
  });
  return { answer, passages };
}

export async function askBibleQuestion(
  question: string,
  translation: Translation,
  readerName?: string | null,
): Promise<AskAnswerResult> {
  const trimmed = question.trim();
  if (!trimmed) throw new Error('Ask a Bible question first');
  assertAiInputAllowed(trimmed);

  const content = await callOpenRouterProxy(
    'bible_ask_full',
    { question: trimmed, translation, readerName },
    'Ask request failed',
    { countsAsUse: reply => !isOffTopic(reply) },
  );
  const trip = parseAskTrip(content, 'Ask request failed');
  // No passage mapped to the question → treat as off-topic and redirect gently
  // (thrown, so it isn't saved). The server spends no answer on it.
  if ('offTopic' in trip || trip.passages.length === 0) throw new Error(OFF_TOPIC_MESSAGE);

  return { question: trimmed, answer: trip.answer, passages: trip.passages, translation };
}

export async function askBibleFollowUp({
  originalQuestion,
  previousAnswer,
  passages,
  followUpQuestion,
  translation,
  readerName,
}: {
  originalQuestion: string;
  previousAnswer: string;
  passages: AskPassage[];
  followUpQuestion: string;
  translation: Translation;
  readerName?: string | null;
}): Promise<AskFollowUpResult> {
  const trimmed = followUpQuestion.trim();
  if (!trimmed) throw new Error('Ask a follow-up first');
  assertAiInputAllowed(trimmed);

  // The server searches again for the follow-up and folds in anything genuinely
  // new — this is what stops the thread from answering everything out of the
  // original handful of passages. A clarifying follow-up ("what do you mean?")
  // that finds nothing new simply leans on the verses already in hand. It sends
  // back only the new verses. The thread's own verses go along as grounding,
  // capped to the server's per-call limit (8) — the earliest (original) ones.
  const content = await callOpenRouterProxy('bible_ask_followup_full', {
    originalQuestion,
    previousAnswer,
    followUpQuestion: trimmed,
    translation,
    passages: toProxyPassages(passages.slice(0, 8)),
    readerName,
  }, 'Follow-up request failed');
  const trip = parseAskTrip(content, 'Follow-up request failed');
  if ('offTopic' in trip) throw new Error('Follow-up request failed: No response returned - please try again');

  return { answer: trip.answer, passages: trip.passages };
}
