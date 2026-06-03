import type { Translation } from '@/constants/BibleBooks';
import { BIBLE_ASK_FOLLOWUP_SYSTEM_PROMPT, BIBLE_ASK_SYSTEM_PROMPT, askLevelGuidance } from '@/lib/aiPrompts/bibleAskPrompt';
import { searchVerses, type SearchResult } from '@/lib/bibleSearch';
import type { ExperienceLevel } from '@/lib/useOnboardingProfile';

export type AskPassage = SearchResult;

export type AskAnswerResult = {
  question: string;
  answer: string;
  passages: AskPassage[];
  translation: Translation;
};

function cleanOpenRouterText(content: string) {
  return content.replace(/^```(?:text)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
}

async function callOpenRouter(body: object, errorLabel: string): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('No API key - add EXPO_PUBLIC_OPENROUTER_API_KEY to your .env file');

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${errorLabel} (${res.status}): ${text}`);
  }

  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('No response returned - please try again');

  return cleanOpenRouterText(content);
}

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
): Promise<AskAnswerResult> {
  const trimmed = question.trim();
  if (!trimmed) throw new Error('Ask a Bible question first');

  const passages = await searchVerses(trimmed, translation);
  const answer = await callOpenRouter({
    model: 'deepseek/deepseek-v4-flash',
    max_tokens: 300,
    temperature: 0.35,
    messages: [
      { role: 'system', content: withLevel(BIBLE_ASK_SYSTEM_PROMPT, experience) },
      {
        role: 'user',
        content: `Question: ${trimmed}\nTranslation: ${translation.toUpperCase()}\n\nBible passages:\n${formatPassages(passages)}`,
      },
    ],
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
}: {
  originalQuestion: string;
  previousAnswer: string;
  passages: AskPassage[];
  followUpQuestion: string;
  translation: Translation;
  experience?: ExperienceLevel | null;
}): Promise<string> {
  const trimmed = followUpQuestion.trim();
  if (!trimmed) throw new Error('Ask a follow-up first');

  return callOpenRouter({
    model: 'deepseek/deepseek-v4-flash',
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
          `Bible passages:\n${formatPassages(passages)}`,
        ].join('\n'),
      },
    ],
  }, 'Follow-up request failed');
}
