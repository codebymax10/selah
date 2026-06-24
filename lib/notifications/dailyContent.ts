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
import {
  currentDayIndex,
  dayReference,
  isJourneyComplete,
  type Journey,
} from '@/lib/journey/types';

// The minimal shape the "return" card needs — a saved highlight is a superset,
// so both a real save and a curated opener flow through the same render path.
export type ReturnVerse = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  verseText: string;
};

// The day index drives which saved highlight resurfaces, rotated so a different
// one comes back each day. dayOffset lets the scheduler look ahead (tomorrow,
// the day after…) while the Home card asks for offset 0 = today.
export function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

// A brand-new reader has nothing saved yet, so the "worth returning to" surface
// would vanish and leave things feeling unfinished. Instead we open with a
// curated verse keyed to why they came (their first onboarding need), so there
// is always something to sit with — and a natural first verse to highlight,
// which then replaces it with the real thing. KJV to match the default
// translation; surfaces truncate long ones the same way they do a highlight.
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
    bookId: 'lamentations', bookName: 'Lamentations', chapter: 3, verse: 22, verseEnd: 23,
    verseText: "It is of the LORD's mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.",
  },
  reflection: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 46, verse: 10,
    verseText: 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.',
  },
  prayer: {
    bookId: 'philippians', bookName: 'Philippians', chapter: 4, verse: 6, verseEnd: 7,
    verseText: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
  },
  answers: {
    bookId: 'proverbs', bookName: 'Proverbs', chapter: 3, verse: 5, verseEnd: 6,
    verseText: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.',
  },
  other: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 23, verse: 1,
    verseText: 'The LORD is my shepherd; I shall not want.',
  },
};

// A stable order over the curated openers so the cold-start fallback can rotate
// instead of repeating one verse. Day 0 always lands on the reader's own need
// (index `base`); later days walk forward through the rest.
const STARTER_NEED_ORDER: CurrentNeed[] = [
  'explanations', 'verses', 'reading_path', 'reflection', 'prayer', 'answers', 'other',
];

// Cold-start fallback for a reader who hasn't saved anything yet. Offset 0 (the
// Home card) always opens with the verse keyed to why they came; later slots in
// the notification window rotate through the other curated openers, so a
// journey-first reader with nothing saved doesn't get the same verse every day.
function pickStarterVerse(firstNeed: CurrentNeed | undefined, dayOffset: number): ReturnVerse {
  const base = Math.max(0, STARTER_NEED_ORDER.indexOf(firstNeed ?? 'other'));
  const i = (base + dayOffset) % STARTER_NEED_ORDER.length;
  return STARTER_VERSES[STARTER_NEED_ORDER[i]];
}

// Tier 2 → 3 of the ladder: a saved highlight resurfaced (rotated by day), or —
// for a reader with nothing saved yet — a curated opener (rotated by day too).
// `today` is injected so the scheduler can reason about future days deterministically.
export function pickReturnVerse(
  highlights: SavedHighlight[],
  firstNeed: CurrentNeed | undefined,
  dayOffset: number,
  today: Date,
): ReturnVerse | null {
  if (highlights.length > 0) {
    const sorted = [...highlights].sort((a, b) => a.savedAt - b.savedAt);
    const index = (dayOfYear(today) + dayOffset) % sorted.length;
    return sorted[index];
  }
  return pickStarterVerse(firstNeed, dayOffset);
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

function verseReference(v: ReturnVerse): string {
  if (v.verseEnd && v.verseEnd > v.verse) {
    return `${v.bookName} ${v.chapter}:${v.verse}-${v.verseEnd}`;
  }
  return `${v.bookName} ${v.chapter}:${v.verse}`;
}

// The full ladder for a given day:
//   1. journey-momentum  — an active, unfinished journey is an open loop and the
//      strongest pull, so it takes priority over a standalone verse. BUT the
//      journey day can only advance in-app, so every queued ping would otherwise
//      advertise the *same* day; `allowJourney` lets the scheduler limit this tier
//      to the nearest ping and fill the rest of the window with verses (so an
//      unopened journey isn't nagged with an identical notification each morning).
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
}): NotificationContent | null {
  const { journey, highlights, firstNeed, dayOffset, today, allowJourney } = args;

  if (allowJourney && journey && journey.days.length > 0 && !isJourneyComplete(journey)) {
    const idx = currentDayIndex(journey);
    const day = journey.days[idx];
    return {
      kind: 'journey',
      title: `Day ${idx + 1} of ${journey.title}`,
      body: `Today: ${day.theme} · ${dayReference(day)}`,
      route: `/journey/${idx}`,
    };
  }

  const v = pickReturnVerse(highlights, firstNeed, dayOffset, today);
  if (!v) return null;
  return {
    kind: 'verse',
    title: 'Worth returning to',
    body: `"${truncate(v.verseText, 140)}" — ${verseReference(v)}`,
    route: '/(tabs)',
  };
}
