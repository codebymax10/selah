import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { BIBLE_ASK_FOLLOWUP_SYSTEM_PROMPT, BIBLE_ASK_SYSTEM_PROMPT, askLevelGuidance } from '@/lib/aiPrompts/bibleAskPrompt';
import { searchVerses, type SearchResult } from '@/lib/bibleSearch';
import { readerLine } from '@/lib/bibleExplain';
import { callOpenRouterProxy, ensureGuestHasQuota } from '@/lib/openRouterProxy';
import type { ExperienceLevel } from '@/lib/useOnboardingProfile';

// Shown when a question doesn't connect to Scripture — usually because it's
// off-topic ("how do I make a pizza"). Thrown (not returned) so it surfaces as a
// gentle prompt to rephrase and is never saved into the reader's library.
const OFF_TOPIC_MESSAGE =
  "I can only help with the Bible, faith, and prayer. Try a topic like hope or forgiveness, or something on your heart.";

export type AskPassage = SearchResult;

export type AskAnswerResult = {
  question: string;
  answer: string;
  passages: AskPassage[];
  translation: Translation;
};

function withLevel(basePrompt: string, experience?: ExperienceLevel | null): string {
  const guidance = askLevelGuidance(experience);
  return guidance ? `${basePrompt}\n\n${guidance}` : basePrompt;
}

function formatPassages(passages: AskPassage[]) {
  return passages
    .map((p, index) => {
      const ref = `${p.bookName} ${p.chapter}:${p.verse}`;
      return `${index + 1}. ${ref}\nText: ${p.text}\nWhy relevant: ${p.relevanceNote}`;
    })
    .join('\n\n');
}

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

  const answer = await callOpenRouterProxy({
    model: 'google/gemini-3.1-flash-lite',
    max_tokens: 300,
    temperature: 0.35,
    messages: [
      { role: 'system', content: withLevel(BIBLE_ASK_SYSTEM_PROMPT, experience) },
      {
        role: 'user',
        content: `Question: ${trimmed}\nTranslation: ${translation.toUpperCase()}\n\nBible passages:\n${formatPassages(passages)}${readerLine(readerName)}`,
      },
    ],
  }, 'Ask request failed', 'ask');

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
}): Promise<string> {
  const trimmed = followUpQuestion.trim();
  if (!trimmed) throw new Error('Ask a follow-up first');
  assertAiInputAllowed(trimmed);

  return callOpenRouterProxy({
    model: 'google/gemini-3.1-flash-lite',
    max_tokens: 240,
    temperature: 0.35,
    messages: [
      { role: 'system', content: withLevel(BIBLE_ASK_FOLLOWUP_SYSTEM_PROMPT, experience) },
      {
        role: 'user',
        content: [
          `Original question: ${originalQuestion}`,
          `Previous answer: ${previousAnswer}`,
          `Follow-up question: ${trimmed}`,
          `Translation: ${translation.toUpperCase()}`,
          '',
          `Bible passages:\n${formatPassages(passages)}${readerLine(readerName)}`,
        ].join('\n'),
      },
    ],
  }, 'Follow-up request failed', 'ask');
}
