import type { Translation } from '@/constants/BibleBooks';
import { BIBLE_EXPLANATION_SYSTEM_PROMPT } from '@/lib/aiPrompts/bibleExplanationPrompt';
import { BIBLE_PASSAGE_CHAT_SYSTEM_PROMPT } from '@/lib/aiPrompts/biblePassageChatPrompt';
import {
  BIBLE_REFLECTION_QUESTION_COUNT,
  BIBLE_REFLECTION_SYSTEM_PROMPT,
} from '@/lib/aiPrompts/bibleReflectionPrompt';

type ExplainKind = 'chapter' | 'verse';

type ExplainOptions = {
  kind: ExplainKind;
  reference: string;
  passageText: string;
  translation: Translation;
};

type ReflectOptions = {
  reference: string;
  passageText: string;
  translation: Translation;
};

export type BibleChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const MAX_PASSAGE_CHARS = 18000;

function truncatePassage(text: string) {
  if (text.length <= MAX_PASSAGE_CHARS) return text;
  return `${text.slice(0, MAX_PASSAGE_CHARS)}\n\n[Passage shortened because it is very long.]`;
}

function parseReflectionQuestions(content: string): string[] {
  const clean = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  const parsed = JSON.parse(clean) as { questions?: unknown };
  if (!Array.isArray(parsed.questions)) throw new Error('Invalid reflection response');

  const questions = parsed.questions
    .filter((q): q is string => typeof q === 'string')
    .map(q => q.trim())
    .filter(Boolean)
    .slice(0, BIBLE_REFLECTION_QUESTION_COUNT);

  if (questions.length !== BIBLE_REFLECTION_QUESTION_COUNT) throw new Error('Invalid reflection response');
  return questions;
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

  return content.replace(/^```(?:text)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
}

export async function explainBiblePassage({
  kind,
  reference,
  passageText,
  translation,
}: ExplainOptions): Promise<string> {
  const label = kind === 'chapter' ? 'chapter' : 'verse selection';
  return callOpenRouter({
    model: 'deepseek/deepseek-v4-flash',
    max_tokens: 360,
    temperature: 0.4,
    messages: [
      { role: 'system', content: BIBLE_EXPLANATION_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Explain this ${label} from the ${translation.toUpperCase()} translation.\n\nReference: ${reference}\n\nPassage:\n${truncatePassage(passageText)}`,
      },
    ],
  }, 'Explanation request failed');
}

export async function generateBibleReflectionQuestions({
  reference,
  passageText,
  translation,
}: ReflectOptions): Promise<string[]> {
  const content = await callOpenRouter({
    model: 'deepseek/deepseek-v4-flash',
    max_tokens: 280,
    temperature: 0.72,
    messages: [
      { role: 'system', content: BIBLE_REFLECTION_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Create reflection questions for this Bible chapter from the ${translation.toUpperCase()} translation.\n\nReference: ${reference}\n\nPassage:\n${truncatePassage(passageText)}`,
      },
    ],
  }, 'Reflection request failed');

  try {
    return parseReflectionQuestions(content);
  } catch {
    throw new Error('Reflection request failed: the response was not usable. Please try again.');
  }
}

export async function chatAboutBiblePassage({
  reference,
  passageText,
  translation,
  messages,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  messages: BibleChatMessage[];
}): Promise<string> {
  return callOpenRouter({
    model: 'deepseek/deepseek-v4-flash',
    max_tokens: 450,
    temperature: 0.55,
    messages: [
      { role: 'system', content: BIBLE_PASSAGE_CHAT_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Use this Bible passage as context when helpful.\n\nReference: ${reference}\nTranslation: ${translation.toUpperCase()}\n\nPassage:\n${truncatePassage(passageText)}`,
      },
      {
        role: 'assistant',
        content: 'Got it. What would you like to ask about it?',
      },
      ...messages.map(message => ({
        role: message.role,
        content: message.content,
      })),
    ],
  }, 'Chat request failed');
}
