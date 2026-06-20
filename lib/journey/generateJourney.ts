import { BIBLE_BOOKS, type BibleBook, type Translation } from '@/constants/BibleBooks';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { JOURNEY_SYSTEM_PROMPT, buildJourneyUserPrompt } from '@/lib/aiPrompts/journeyPrompt';
import { callOpenRouterProxy } from '@/lib/openRouterProxy';
import {
  EXPERIENCE_LABELS,
  NEED_LABELS,
  REASON_LABELS,
  type OnboardingProfile,
} from '@/lib/useOnboardingProfile';
import type { Journey, JourneyBasis, JourneyDay } from '@/lib/journey/types';

const MIN_DAYS = 5;
const MAX_DAYS = 14;

// ── Book lookup ─────────────────────────────────────────────────────────────
// The model is told to use the exact display names, but we normalize defensively
// to absorb spacing/casing/numbering slips ("1st Corinthians", "Psalm", etc.).

function normalizeBookName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
    .replace(/\bfirst\b/g, '1')
    .replace(/\bsecond\b/g, '2')
    .replace(/\bthird\b/g, '3')
    .replace(/[^a-z0-9]/g, '');
}

const BOOK_BY_NORMALIZED: Map<string, BibleBook> = (() => {
  const map = new Map<string, BibleBook>();
  for (const book of BIBLE_BOOKS) {
    map.set(normalizeBookName(book.name), book);
    map.set(normalizeBookName(book.id.replace(/\+/g, ' ')), book);
  }
  // A few high-frequency aliases the model tends to produce.
  const aliases: Record<string, string> = {
    psalm: 'Psalms',
    revelations: 'Revelation',
    canticles: 'Song of Solomon',
    songofsongs: 'Song of Solomon',
    qoheleth: 'Ecclesiastes',
  };
  for (const [alias, target] of Object.entries(aliases)) {
    const book = BIBLE_BOOKS.find(b => b.name === target);
    if (book) map.set(alias, book);
  }
  return map;
})();

function findBook(name: unknown): BibleBook | null {
  if (typeof name !== 'string' || !name.trim()) return null;
  return BOOK_BY_NORMALIZED.get(normalizeBookName(name)) ?? null;
}

// ── Profile → prompt description ─────────────────────────────────────────────

export function describeReader(profile: OnboardingProfile, previousTitle?: string): string {
  const reason =
    profile.reason === 'other' && profile.customReason
      ? profile.customReason
      : REASON_LABELS[profile.reason];
  const needs = profile.needs
    .map(n => (n === 'other' && profile.customNeed ? profile.customNeed : NEED_LABELS[n]))
    .join(', ');
  const lines = [
    `- Name: ${profile.name}`,
    `- Why they came: ${reason}`,
    `- Familiarity with the Bible: ${EXPERIENCE_LABELS[profile.experience]}`,
    `- What they most want help with: ${needs || 'general guidance'}`,
  ];
  if (previousTitle) {
    lines.push(
      `- They just finished a journey titled "${previousTitle}". Design a fresh next step that builds on it without repeating the same passages.`,
    );
  }
  return lines.join('\n');
}

// ── JSON parsing ──────────────────────────────────────────────────────────────

type RawDay = { theme?: unknown; book?: unknown; chapter?: unknown; verseStart?: unknown; verseEnd?: unknown };
type RawPlan = { title?: unknown; subtitle?: unknown; days?: unknown };

function parsePlan(content: string): RawPlan {
  const clean = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  // Be forgiving of leading/trailing prose by extracting the outermost object.
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  const slice = start >= 0 && end > start ? clean.slice(start, end + 1) : clean;
  return JSON.parse(slice) as RawPlan;
}

function toPositiveInt(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Validate one raw day against the canonical book list. Returns a clean day
// (without index/completed, added by the caller) or null to drop it.
function validateDay(raw: RawDay): Omit<JourneyDay, 'index' | 'completed'> | null {
  const book = findBook(raw.book);
  if (!book) return null;

  const chapter = toPositiveInt(raw.chapter);
  if (!chapter || chapter > book.chapters) return null;

  const verseStart = toPositiveInt(raw.verseStart) ?? 1;
  let verseEnd = toPositiveInt(raw.verseEnd) ?? undefined;
  if (verseEnd != null && verseEnd < verseStart) verseEnd = verseStart;

  const theme = typeof raw.theme === 'string' ? raw.theme.trim() : '';
  if (!theme) return null;

  return {
    theme: theme.slice(0, 80),
    bookId: book.id,
    bookName: book.name,
    chapter,
    verseStart,
    verseEnd,
  };
}

export class JourneyGenerationError extends Error {}

/**
 * Generate a validated journey for a reader. The plan skeleton comes from the
 * model; every reference is checked against BibleBooks and invalid days are
 * dropped. Throws JourneyGenerationError if too little survives validation.
 */
export async function generateJourney(args: {
  profile: OnboardingProfile;
  translation: Translation;
  focus?: string;
  previousTitle?: string;
}): Promise<Journey> {
  const { profile, translation, focus, previousTitle } = args;

  // Inappropriate / injection focus → tell the reader and stop (don't build a
  // plan around it). Off-topic-but-clean focus (e.g. "pizza recipe") passes the
  // screen and is neutralized by the prompt's scope guard, so a plan still forms.
  if (focus) assertAiInputAllowed(focus);

  const content = await callOpenRouterProxy(
    {
      model: 'google/gemini-3.1-flash-lite',
      max_tokens: 1800,
      temperature: 0.7,
      messages: [
        { role: 'system', content: JOURNEY_SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildJourneyUserPrompt({
            allowedBooks: BIBLE_BOOKS.map(b => b.name),
            description: describeReader(profile, previousTitle),
            focus,
          }),
        },
      ],
    },
    'Journey request failed',
    'journey',
  );

  return finalizeJourney(content, translation, profile);
}

/**
 * Parse, validate, and assemble a model response into a Journey. Shared by
 * generation and revision: every reference is checked against BibleBooks, invalid
 * days are dropped, and the result is bounded to the 5–14 day envelope.
 */
export function finalizeJourney(
  content: string,
  translation: Translation,
  profile: OnboardingProfile,
): Journey {
  let plan: RawPlan;
  try {
    plan = parsePlan(content);
  } catch {
    throw new JourneyGenerationError('The journey response was not usable. Please try again.');
  }

  const rawDays = Array.isArray(plan.days) ? (plan.days as RawDay[]) : [];
  const days: JourneyDay[] = rawDays
    .map(validateDay)
    .filter((d): d is Omit<JourneyDay, 'index' | 'completed'> => d !== null)
    .slice(0, MAX_DAYS)
    .map((d, index) => ({ ...d, index, completed: false }));

  if (days.length < MIN_DAYS) {
    throw new JourneyGenerationError('Could not shape a full journey right now. Please try again.');
  }

  const title = typeof plan.title === 'string' && plan.title.trim()
    ? plan.title.trim().slice(0, 60)
    : 'Your Bible Journey';
  const subtitle = typeof plan.subtitle === 'string' && plan.subtitle.trim()
    ? plan.subtitle.trim().slice(0, 160)
    : 'A gentle path through Scripture, shaped for you.';

  const basis: JourneyBasis = {
    reason: profile.reason,
    experience: profile.experience,
    needs: profile.needs,
  };

  const now = Date.now();
  return {
    id: `journey-${now}`,
    title,
    subtitle,
    createdAt: now,
    days,
    translation,
    basis,
  };
}
