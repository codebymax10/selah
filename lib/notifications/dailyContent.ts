// Single source of truth for "what verse comes back today". Both the Home
// "Worth returning to" card and the daily notification draw from here, so the
// notification a reader taps in the morning matches the card they then see —
// one coherent thought per day, not two unrelated ones.
//
// Pure + synchronous: callers pass already-loaded data (highlights, profile,
// journey) so this can run inside a React render OR inside the notification
// scheduler, which has no React context. No network, no AsyncStorage here.

import type { CurrentNeed } from '@/lib/useOnboardingProfile';
import type { SavedHighlight } from '@/lib/useLibrary';
// Relative (not @/) so node's test runner can import this module directly,
// matching journeySyncHelpers.
import {
  currentDayIndex,
  dayReference,
  isJourneyComplete,
  type Journey,
} from '../journey/types.ts';
import { dayOfYear, isReturningPing } from './cadence.ts';
import { quoteVerse } from '../quoteVerse.ts';

// The minimal shape the "return" card needs — a saved highlight is a superset,
// so both a real save and a curated opener flow through the same render path.
export type ReturnVerse = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  verseText: string;
  translation?: string;
};

// dayOfYear drives which saved highlight resurfaces, rotated so a different one
// comes back each day; dayOffset lets the scheduler look ahead (tomorrow, the day
// after…) while the Home card asks for offset 0 = today. The helper lives in
// ./cadence so it stays unit-testable apart from this module's app-only imports.

// A brand-new reader has nothing saved yet, so the "worth returning to" surface
// would vanish and leave things feeling unfinished. Instead we open with a
// curated verse keyed to why they came (their first onboarding need), so there
// is always something to sit with — and a natural first verse to highlight,
// which then replaces it with the real thing. The bundled text is KJV (public
// domain, always available offline); the notification scheduler swaps in the
// reader's translation via applyStarterTexts. SINGLE verses only, so the quote
// fits a notification or widget in full.
export const STARTER_VERSES: Record<CurrentNeed, ReturnVerse> = {
  explanations: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 119, verse: 105,
    verseText: 'Thy word is a lamp unto my feet, and a light unto my path.',
  },
  verses: {
    bookId: 'isaiah', bookName: 'Isaiah', chapter: 41, verse: 10,
    verseText: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.',
  },
  reading_path: {
    bookId: 'lamentations', bookName: 'Lamentations', chapter: 3, verse: 22,
    verseText: "It is of the LORD's mercies that we are not consumed, because his compassions fail not.",
  },
  reflection: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 46, verse: 10,
    verseText: 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.',
  },
  prayer: {
    bookId: 'philippians', bookName: 'Philippians', chapter: 4, verse: 6,
    verseText: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.',
  },
  consistency: {
    bookId: 'galatians', bookName: 'Galatians', chapter: 6, verse: 9,
    verseText: 'And let us not be weary in well doing: for in due season we shall reap, if we faint not.',
  },
  answers: {
    bookId: 'proverbs', bookName: 'Proverbs', chapter: 3, verse: 5,
    verseText: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.',
  },
  other: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 23, verse: 1,
    verseText: 'The LORD is my shepherd; I shall not want.',
  },
};

// A stable order over the curated openers so any curated rotation walks forward
// instead of repeating one verse. Day 0 always lands on the reader's own need
// (index `base`); later slots walk forward through the rest.
const STARTER_NEED_ORDER: CurrentNeed[] = [
  'explanations', 'verses', 'reading_path', 'reflection', 'prayer', 'consistency', 'answers', 'other',
];

// The curated starters with their wording swapped for the reader's translation.
// The notification scheduler resolves each verse's text (through the chapter
// cache) and passes the results here, keeping this module pure; any verse it
// couldn't resolve keeps the bundled KJV so a curated ping never goes blank.
export function applyStarterTexts(
  texts: Partial<Record<CurrentNeed, string>>,
): Record<CurrentNeed, ReturnVerse> {
  const out = {} as Record<CurrentNeed, ReturnVerse>;
  for (const need of STARTER_NEED_ORDER) {
    const text = texts[need]?.trim();
    out[need] = text ? { ...STARTER_VERSES[need], verseText: text } : STARTER_VERSES[need];
  }
  return out;
}

// The curated openers as a rotation that LEADS with the verse keyed to why the
// reader came (their first onboarding need), then walks forward through the rest.
// Used both for the cold-start path and the sparse-saves blend below.
function curatedRotation(
  firstNeed: CurrentNeed | undefined,
  starters: Record<CurrentNeed, ReturnVerse>,
): ReturnVerse[] {
  const base = Math.max(0, STARTER_NEED_ORDER.indexOf(firstNeed ?? 'other'));
  return STARTER_NEED_ORDER.map(
    (_, k) => starters[STARTER_NEED_ORDER[(base + k) % STARTER_NEED_ORDER.length]],
  );
}

// Below this many usable saves a reader doesn't have enough of their own verses to
// rotate without showing the same one for days, so we blend in curated openers.
const MIN_SAVES_FOR_SOLO = 8;

// Tier 2 → 3 of the ladder: a saved highlight resurfaced (rotated by day), curated
// openers blended in while saves are sparse, or — with nothing saved — a curated
// opener. `today` is injected so the scheduler can reason about future days
// deterministically.
export function pickReturnVerse(
  highlights: SavedHighlight[],
  firstNeed: CurrentNeed | undefined,
  dayOffset: number,
  today: Date,
  starters: Record<CurrentNeed, ReturnVerse> = STARTER_VERSES,
): ReturnVerse | null {
  // Only resurface saves that actually carry their text. A legacy/empty save
  // (verseText === '') would render a blank quote on the Home card and a literal
  // `"" — ref` notification body — and the notification scheduler is offline-pure,
  // so it can never fetch the missing text back.
  // Single verses only: the Home card shows the quote in full (no "…"), and a
  // multi-verse range (e.g. Philippians 4:8-12) runs far too long for it.
  const usable = highlights
    .filter(h => h.verseText.trim() !== '' && !(h.verseEnd && h.verseEnd > h.verse))
    .sort((a, b) => a.savedAt - b.savedAt);

  // Enough of their own to stay fresh unaided — rotate strictly through them, a
  // different one each day.
  if (usable.length >= MIN_SAVES_FOR_SOLO) {
    return usable[(dayOfYear(today) + dayOffset) % usable.length];
  }

  const curated = curatedRotation(firstNeed, starters);

  // Nothing saved yet → the curated opener (rotated for the notification look-ahead).
  if (usable.length === 0) {
    return curated[dayOffset % curated.length];
  }

  // Sparse (1–4 saves): interleave their verse(s) with curated openers so the surface
  // alternates their-save → curated → their-save → curated… instead of repeating the
  // same verse every morning while the reading habit is still forming. Their own saves
  // lead each pair; the curated slots walk forward so they vary too.
  const blend: ReturnVerse[] = [];
  for (let i = 0; i < curated.length; i++) {
    blend.push(usable[i % usable.length]);
    blend.push(curated[i]);
  }
  return blend[(dayOfYear(today) + dayOffset) % blend.length];
}

// The Home card's eyebrow for the day's verse (shared with the iOS widget): the
// reader's own verse resurfaced, the brand-new reader's first verse, or — on a
// blended curated day for a reader who's saved a little — a neutral "for today".
// Whether it's their own save is a per-verse check, since sparse saves are
// interleaved with curated openers day by day (see pickReturnVerse).
export function returnVerseEyebrow(
  verse: Pick<ReturnVerse, 'bookId' | 'chapter' | 'verse'>,
  highlights: Pick<SavedHighlight, 'bookId' | 'chapter' | 'verse'>[],
): 'WORTH RETURNING TO' | 'A VERSE TO BEGIN WITH' | 'A VERSE FOR TODAY' {
  const isOwnSave = highlights.some(
    h => h.bookId === verse.bookId && h.chapter === verse.chapter && h.verse === verse.verse,
  );
  if (isOwnSave) return 'WORTH RETURNING TO';
  return highlights.length === 0 ? 'A VERSE TO BEGIN WITH' : 'A VERSE FOR TODAY';
}

export type NotificationKind = 'journey' | 'verse';

export type NotificationContent = {
  kind: NotificationKind;
  title: string;
  body: string;
  /** Deep-link target opened when the notification is tapped. */
  route: string;
};

function truncate(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}

export function verseReference(v: ReturnVerse): string {
  if (v.verseEnd && v.verseEnd > v.verse) {
    return `${v.bookName} ${v.chapter}:${v.verse}-${v.verseEnd}`;
  }
  return `${v.bookName} ${v.chapter}:${v.verse}`;
}

// The full ladder for a given day:
//   1. journey-momentum  — an active, unfinished journey is an open loop and the
//      strongest pull, so it takes priority over a standalone verse. The journey
//      day only advances in-app, so a lapsed reader would otherwise see the
//      identical "Day N" each morning of their absence; the dayOffset (= days
//      since last open) switches the copy to a warm "come back and continue"
//      framing past day two, so an absence reads as gentle re-engagement, not a
//      stuck repeat. (`allowJourney` is still false on verse days, so the ~20%
//      saved-verse rhythm survives even mid-journey.)
//   2. worth-returning-to — the reader's own saved verse, resurfaced.
//   3. curated           — the cold-start opener, so a new reader still gets pinged.
// Returns null only if there is genuinely nothing to say (shouldn't happen, since
// the curated tier always resolves).
export function buildNotificationContent(args: {
  journey: Journey | null;
  highlights: SavedHighlight[];
  firstNeed: CurrentNeed | undefined;
  dayOffset: number;
  today: Date;
  allowJourney: boolean;
  /** Curated starters resolved into the reader's translation (applyStarterTexts). */
  starters?: Record<CurrentNeed, ReturnVerse>;
}): NotificationContent | null {
  const { journey, highlights, firstNeed, dayOffset, today, allowJourney, starters } = args;

  if (allowJourney && journey && journey.days.length > 0 && !isJourneyComplete(journey)) {
    const idx = currentDayIndex(journey);
    const day = journey.days[idx];
    // A ping that fires two+ days out means the reader has been away (see
    // isReturningPing): pull them back to continue rather than repeating the
    // on-track "Day N · theme" they've now seen unopened for days.
    return isReturningPing(dayOffset)
      ? {
          kind: 'journey',
          title: 'Pick up where you left off',
          body: `Day ${idx + 1} of ${journey.title} · ${day.theme}`,
          route: `/journey/${idx}`,
        }
      : {
          kind: 'journey',
          title: `Day ${idx + 1} of ${journey.title}`,
          // The day's hook is the open loop planted at last night's seal — the
          // notification pays it off. Older plans without hooks keep the
          // theme-and-reference framing.
          body: day.hook ? day.hook : `Today: ${day.theme} · ${dayReference(day)}`,
          route: `/journey/${idx}`,
        };
  }

  const v = pickReturnVerse(highlights, firstNeed, dayOffset, today, starters);
  if (!v) return null;
  return {
    kind: 'verse',
    title: 'Worth returning to',
    body: `${quoteVerse(truncate(v.verseText, 140))} — ${verseReference(v)}`,
    route: '/(tabs)',
  };
}
