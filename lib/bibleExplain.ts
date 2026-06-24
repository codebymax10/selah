import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { BIBLE_REFLECTION_QUESTION_COUNT } from '@/lib/aiPrompts/bibleReflectionPrompt';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';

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
  feature?: 'explanation' | 'journey_day';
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
  const isDevotional = style === 'devotional';
  return callOpenRouterProxy(
    isDevotional ? 'bible_devotional_explain' : 'bible_explain',
    {
      kind: kind === 'chapter' ? 'chapter' : 'verse',
      reference,
      passageText: truncatePassage(passageText),
      translation,
      readerName,
    },
    'Explanation request failed',
  );
}

export async function generateBibleReflectionQuestions({
  reference,
  passageText,
  translation,
  feature = 'explanation',
}: ReflectOptions): Promise<string[]> {
  const content = await callOpenRouterProxy('bible_reflection', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    context: feature === 'journey_day' ? 'journey' : 'reader',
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

  return callOpenRouterProxy('bible_passage_chat', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    messages: messages.slice(-12),
    readerName,
  }, 'Chat request failed');
}
