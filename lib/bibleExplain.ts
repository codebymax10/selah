import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { BIBLE_REFLECTION_QUESTION_COUNT } from '@/lib/aiConstants';
import { callOpenRouterProxy, type ScriptureSourcePayload } from '@/lib/openRouterProxy';

type ExplainKind = 'chapter' | 'verse';

// 'sections' → the labeled Meaning/Context/For today cards used by the Bible
// reader. 'devotional' → one flowing block used by reading plans (journeys).
type ExplainStyle = 'sections' | 'devotional';

type ExplainOptions = {
  kind: ExplainKind;
  reference: string;
  passageText: string;
  translation: Translation;
  source?: ScriptureSourcePayload;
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
  source?: ScriptureSourcePayload;
};

export type BibleChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

// One beat of the guided reflection. A question turn carries the next question
// (takeaway null) — grounded in a real detail from the passage, which the server
// verifies via a hidden "anchor" the reader never sees. The closing turn carries
// the takeaway (question null) — a short summary of what surfaced.
export type ReflectionTurn = {
  question: string | null;
  takeaway: string | null;
};

// A question the companion asked and what the reader wrote back. Drives the
// next turn so the reply can respond to the reader's actual words.
export type ReflectionExchange = { question: string; answer: string };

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

function parseReflectionTurn(content: string): ReflectionTurn {
  const clean = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  // The model also returns a hidden "anchor" (a real phrase from the passage) the
  // server verifies the question was grounded in; the client ignores it and keeps
  // only the question text the reader actually sees.
  const parsed = JSON.parse(clean) as Partial<{ question: unknown; takeaway: unknown }>;
  // A question turn returns a question; the closing turn returns a takeaway.
  // Whichever is absent collapses to null so the UI knows which beat this is.
  const question = typeof parsed.question === 'string' && parsed.question.trim() ? parsed.question.trim() : null;
  const takeaway = typeof parsed.takeaway === 'string' && parsed.takeaway.trim() ? parsed.takeaway.trim() : null;
  if (!question && !takeaway) throw new Error('Invalid reflection response');
  return { question, takeaway };
}

export async function explainBiblePassage({
  kind,
  reference,
  passageText,
  translation,
  source,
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
      source,
      readerName,
    },
    'Explanation request failed',
  );
}

export async function generateBibleReflectionQuestions({
  reference,
  passageText,
  translation,
  source,
  feature = 'explanation',
}: ReflectOptions): Promise<string[]> {
  const content = await callOpenRouterProxy('bible_reflection', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    context: feature === 'journey_day' ? 'journey' : 'reader',
    source,
  }, 'Reflection request failed');

  try {
    return parseReflectionQuestions(content);
  } catch {
    throw new Error('Reflection request failed: the response was not usable. Please try again.');
  }
}

// The journey day's Reflect is a single beat: one warm question grounded in the
// day's passage. Returns just the question text (the server ships it as JSON).
export async function generateJourneyReflectionQuestion({
  reference,
  passageText,
  translation,
  source,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  source?: ScriptureSourcePayload;
}): Promise<string> {
  const content = await callOpenRouterProxy('journey_reflect_question', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    source,
  }, 'Reflection request failed');

  try {
    const clean = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const parsed = JSON.parse(clean) as { question?: unknown };
    const question = typeof parsed.question === 'string' ? parsed.question.trim() : '';
    if (!question) throw new Error('empty');
    return question;
  } catch {
    throw new Error('Reflection request failed: the response was not usable. Please try again.');
  }
}

// The closing beat: the reader answered the question; the companion replies with
// one short line that acknowledges them and hands them a tiny next step. The
// reader's answer is screened before it leaves the device.
export async function generateJourneyReflectionClose({
  reference,
  passageText,
  translation,
  question,
  answer,
  source,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  question: string;
  answer: string;
  source?: ScriptureSourcePayload;
}): Promise<string> {
  if (answer.trim()) assertAiInputAllowed(answer);
  return callOpenRouterProxy('journey_reflect_close', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    question,
    answer,
    source,
  }, 'Reflection request failed');
}

// One turn of the guided-pause reflection. `stage` opens the pause, continues it
// in response to the reader, or closes it with a verse to carry. The reader's
// latest answer is screened before it leaves the device.
export async function generateReflectionTurn({
  reference,
  passageText,
  translation,
  readerName,
  stage,
  exchanges,
  source,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  readerName?: string | null;
  stage: 'open' | 'continue' | 'close';
  exchanges: ReflectionExchange[];
  source?: ScriptureSourcePayload;
}): Promise<ReflectionTurn> {
  const lastAnswer = exchanges[exchanges.length - 1]?.answer;
  if (lastAnswer) assertAiInputAllowed(lastAnswer);

  const content = await callOpenRouterProxy('bible_reflection_chat', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    readerName,
    stage,
    exchanges,
    source,
  }, 'Reflection request failed');

  try {
    return parseReflectionTurn(content);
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
  source,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  messages: BibleChatMessage[];
  readerName?: string | null;
  source?: ScriptureSourcePayload;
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
    source,
  }, 'Chat request failed');
}
