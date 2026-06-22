import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import {
  BIBLE_DEVOTIONAL_EXPLANATION_SYSTEM_PROMPT,
  BIBLE_EXPLANATION_SYSTEM_PROMPT,
} from '@/lib/aiPrompts/bibleExplanationPrompt';
import { BIBLE_PASSAGE_CHAT_SYSTEM_PROMPT } from '@/lib/aiPrompts/biblePassageChatPrompt';
import {
  BIBLE_REFLECTION_QUESTION_COUNT,
  BIBLE_REFLECTION_SYSTEM_PROMPT,
} from '@/lib/aiPrompts/bibleReflectionPrompt';
import { callOpenRouterProxy, type AiFeature } from '@/lib/openRouterProxy';

type ExplainKind = 'chapter' | 'verse';

// 'sections' → the labeled Meaning/Context/For today cards used by the Bible
// reader. 'devotional' → one flowing block used by reading plans (journeys).
type ExplainStyle = 'sections' | 'devotional';

type ExplainOptions = {
  kind: ExplainKind;
  reference: string;
  passageText: string;
  translation: Translation;
  style?: ExplainStyle;
  // The reader's first name, woven in so the reading speaks to them — never
  // forced (the prompt is told it may use it at most once).
  readerName?: string | null;
};

type ReflectOptions = {
  reference: string;
  passageText: string;
  translation: Translation;
  // Reader reflections count against the 'explanation' taste; journey-day
  // reflections count against the journey's own allowance.
  feature?: AiFeature;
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

// A short, optional line that lets the model address the reader by name. Returns
// '' when there is no usable name, so prompts stay clean for anonymous readers.
export function readerLine(name?: string | null): string {
  const trimmed = name?.trim();
  return trimmed ? `\n\nReader's first name: ${trimmed}` : '';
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

export async function explainBiblePassage({
  kind,
  reference,
  passageText,
  translation,
  style = 'sections',
  readerName,
}: ExplainOptions): Promise<string> {
  const label = kind === 'chapter' ? 'chapter' : 'verse selection';
  const isDevotional = style === 'devotional';
  const systemPrompt = isDevotional
    ? BIBLE_DEVOTIONAL_EXPLANATION_SYSTEM_PROMPT
    : BIBLE_EXPLANATION_SYSTEM_PROMPT;
  return callOpenRouterProxy({
    model: 'google/gemini-3.1-flash-lite',
    // The sections style returns two parts (warm reading + study breakdown), so
    // it needs more room than the single-block devotional.
    max_tokens: isDevotional ? 360 : 560,
    temperature: isDevotional ? 0.4 : 0.5,
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Explain this ${label} from the ${translation.toUpperCase()} translation.\n\nReference: ${reference}\n\nPassage:\n${truncatePassage(passageText)}${readerLine(readerName)}`,
      },
    ],
  }, 'Explanation request failed', isDevotional ? 'journey_day' : 'explanation');
}

export async function generateBibleReflectionQuestions({
  reference,
  passageText,
  translation,
  feature = 'explanation',
}: ReflectOptions): Promise<string[]> {
  const content = await callOpenRouterProxy({
    model: 'google/gemini-3.1-flash-lite',
    max_tokens: 280,
    temperature: 0.72,
    messages: [
      { role: 'system', content: BIBLE_REFLECTION_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Create reflection questions for this Bible chapter from the ${translation.toUpperCase()} translation.\n\nReference: ${reference}\n\nPassage:\n${truncatePassage(passageText)}`,
      },
    ],
  }, 'Reflection request failed', feature);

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
  readerName,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  messages: BibleChatMessage[];
  readerName?: string | null;
}): Promise<string> {
  // Screen the reader's most recent message before sending it on.
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  if (lastUser) assertAiInputAllowed(lastUser.content);

  return callOpenRouterProxy({
    model: 'google/gemini-3.1-flash-lite',
    max_tokens: 450,
    temperature: 0.55,
    messages: [
      { role: 'system', content: BIBLE_PASSAGE_CHAT_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Use this Bible passage as context when helpful.\n\nReference: ${reference}\nTranslation: ${translation.toUpperCase()}\n\nPassage:\n${truncatePassage(passageText)}${readerLine(readerName)}`,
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
  }, 'Chat request failed', 'ask');
}
