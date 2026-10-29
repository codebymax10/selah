import type { Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { callOpenRouterProxy, type ScriptureSourcePayload } from '@/lib/openRouterProxy';

type ExplainKind = 'chapter' | 'verse';

// 'sections' → the labeled Context / What it means / For your life cards used
// by the Bible reader. 'devotional' → one flowing block used by reading plans
// (journeys).
type ExplainStyle = 'sections' | 'devotional';

type ExplainOptions = {
  kind: ExplainKind;
  reference: string;
  passageText: string;
  translation: Translation;
  source?: ScriptureSourcePayload;
  style?: ExplainStyle;
  // 'devotional' only: the day's place in the plan, supporting a distinct lesson.
  journey?: {
    title: string;
    dayNumber: number;
    dayCount: number;
    theme: string;
    hook?: string;
    previousTheme?: string;
    nextHook?: string;
  };
};

export type BibleChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  passages?: import('@/lib/bibleAsk').AskPassage[];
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

// One labeled part of a sectioned explanation, as the server renders it:
// "Context: …", "What it means: …", "Worth knowing: …", "For your life: …"
// separated by blank lines. "Worth knowing" is left out when there is no
// certain detail to share.
export type ExplanationSection = { label: string; text: string };

const SECTION_LABELS = [
  { label: 'Context', optional: false },
  { label: 'What it means', optional: false },
  { label: 'Worth knowing', optional: true },
  { label: 'For your life', optional: false },
];

// Splits a sectioned explanation into its cards. Returns null for anything
// else — explanations saved before sections existed stay one flowing block.
export function parseExplanationSections(reading: string): ExplanationSection[] | null {
  const paragraphs = reading.trim().split(/\n{2,}/);
  const sections: ExplanationSection[] = [];
  let next = 0;
  for (const { label, optional } of SECTION_LABELS) {
    const paragraph = paragraphs[next];
    if (paragraph?.startsWith(`${label}: `)) {
      sections.push({ label, text: paragraph.slice(label.length + 2).trim() });
      next += 1;
    } else if (!optional) {
      return null;
    }
  }
  return next === paragraphs.length ? sections : null;
}

export async function explainBiblePassage({
  kind,
  reference,
  passageText,
  translation,
  source,
  style = 'sections',
  journey,
}: ExplainOptions): Promise<string> {
  const isDevotional = style === 'devotional';
  return callOpenRouterProxy(
    isDevotional ? 'bible_devotional_explain' : 'bible_explain_sections',
    {
      kind: kind === 'chapter' ? 'chapter' : 'verse',
      reference,
      passageText: truncatePassage(passageText),
      translation,
      source,
      ...(isDevotional && journey
        ? {
            journeyTitle: journey.title,
            dayNumber: journey.dayNumber,
            dayCount: journey.dayCount,
            theme: journey.theme,
            hook: journey.hook,
            previousTheme: journey.previousTheme,
            nextHook: journey.nextHook,
          }
        : {}),
    },
    'Explanation request failed',
  );
}

// The journey day's Reflect is a single beat: one warm question grounded in the
// day's passage. Returns just the question text (the server ships it as JSON).
export async function generateJourneyReflectionQuestion({
  reference,
  passageText,
  translation,
  source,
  theme,
  explanation,
  previousQuestion,
  previousAnswer,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  source?: ScriptureSourcePayload;
  // The day's theme and the explanation the reader just read. Both are authored
  // (or already generated) by the time Reflect opens, so the question can build on
  // the angle this day actually took instead of re-deriving one from the passage.
  theme?: string;
  explanation?: string;
  // The previous day's reflection, so today's question can pick up the reader's
  // own thread — the plan's readings are fixed, but this live beat is where the
  // journey remembers them. Absent on day one and on days where nothing was written.
  previousQuestion?: string;
  previousAnswer?: string;
}): Promise<{ question: string; starters: string[] }> {
  const content = await callOpenRouterProxy('journey_reflect_question', {
    reference,
    passageText: truncatePassage(passageText),
    translation,
    source,
    ...(theme?.trim() ? { theme: theme.trim() } : {}),
    ...(explanation?.trim() ? { explanation: explanation.trim().slice(0, 2_500) } : {}),
    ...(previousAnswer?.trim()
      ? {
          previousAnswer: previousAnswer.trim().slice(0, 1_200),
          ...(previousQuestion?.trim() ? { previousQuestion: previousQuestion.trim().slice(0, 300) } : {}),
        }
      : {}),
  }, 'Reflection request failed');

  try {
    const clean = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const parsed = JSON.parse(clean) as { question?: unknown; starters?: unknown };
    const question = typeof parsed.question === 'string' ? parsed.question.trim() : '';
    if (!question) throw new Error('empty');
    // Tappable starting points for the answer. Best-effort: a roll without them
    // (or an older deployed prompt) still yields a usable question.
    const all = Array.isArray(parsed.starters)
      ? parsed.starters
          .filter((s): s is string => typeof s === 'string')
          .map(s => s.replace(/["“”]/g, '').trim())
          .filter(s => s.length > 0 && s.length <= 40)
      : [];
    // Cap at three, but the LAST starter is the graceful out ("Nothing comes to
    // mind") — when the model over-delivers, drop from the middle, never the out.
    const starters = all.length > 3 ? [...all.slice(0, 2), all[all.length - 1]] : all;
    return { question, starters };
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
    // The server rejects any turn over 1,200 chars; a long saved answer must
    // not wedge the whole conversation.
    messages: messages.slice(-12).map(m => ({ ...m, content: m.content.slice(0, 1200) })),
    readerName,
    source,
  }, 'Chat request failed');
}
