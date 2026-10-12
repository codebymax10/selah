// The data contract between the app and the iOS widget extension
// (targets/widget/Snapshot.swift decodes exactly this shape — change both
// together and bump `v`). The widget can't run JS or read AsyncStorage, so the
// app pre-renders everything a widget shows: the Home verse card's verse for
// each of the next 30 days (so it keeps turning while the app stays closed),
// the Verse of the Day for the next two weeks, the verses the reader set from
// the Bible reader (More → Set as Lock/Home Screen widget), today's journey
// card (plus the card it turns into at midnight), the reader's saved verses
// (only so a widget pinned to one before "Chosen in Selah" existed keeps it),
// and where they left off reading.
//
// Pure — callers pass loaded data — so node's test runner can load it.
import type { SavedHighlight } from '@/lib/useLibrary';
import type { CurrentNeed } from '@/lib/useOnboardingProfile';
import { BIBLE_BOOKS } from '../../constants/BibleBooks.ts';
import {
  completedCount,
  currentDayIndex,
  daySealedToday,
  dayReference,
  isJourneyComplete,
  type Journey,
} from '../journey/types.ts';
import {
  pickReturnVerse,
  returnVerseEyebrow,
  verseReference,
  type ReturnVerse,
} from '../notifications/dailyContent.ts';
import { widgetLinks } from './widgetLinks.ts';
import { bookName, verseOfTheDay, type VotdRef } from './verseOfTheDay.ts';
import { verseForQuoting } from '../quoteVerse.ts';

export const WIDGET_SNAPSHOT_VERSION = 1;
/** Days of the Home verse baked ahead, so the widget keeps turning through an absence. */
export const WIDGET_VERSE_DAYS = 30;
/** Days of the Verse of the Day baked ahead (each costs a chapter fetch). */
export const WIDGET_VOTD_DAYS = 14;
/** Saved verses kept for widgets pinned to one under the old picker, newest first. */
const MAX_SAVED = 100;
/** Longest saved verse (characters) the old pin picker offered. */
export const WIDGET_VERSE_MAX_CHARS = 220;
/** A verse chosen in the reader can be a long range; the widget trims anything
 *  past what fits, so there's no point carrying more than this. */
const CHOSEN_MAX_CHARS = 600;

export type WidgetVerse = {
  text: string;
  /** "Psalms 46:10" — the widget uppercases it where the app does. */
  reference: string;
  link: string;
};

export type WidgetDailyVerse = WidgetVerse & {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** The Home card's eyebrow for this day (or VERSE OF THE DAY). */
  label: ReturnType<typeof returnVerseEyebrow> | 'VERSE OF THE DAY';
};

export type WidgetSavedVerse = WidgetVerse & { id: string };

/** A verse the reader chose in the app, as the widget is handed it. */
export type WidgetChosenInput = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  text: string;
};

export type WidgetJourneyCard = {
  kind: 'active' | 'rest' | 'next' | 'invite';
  /** The card's gilt eyebrow, exactly as the Home JourneyCard sets it. */
  eyebrow: string;
  title: string;
  body?: string;
  /** "DAY 4 OF 7" */
  meta?: string;
  /** "JOHN 3:1-21" */
  reference?: string;
  cta?: string;
  dayNumber?: number;
  totalDays?: number;
  completedDays?: number;
  link: string;
};

export type WidgetJourneyEntry = {
  /** Local calendar day this card starts showing, YYYY-MM-DD. */
  from: string;
  card: WidgetJourneyCard;
};

export type WidgetSnapshot = {
  v: number;
  writtenAt: number;
  days: WidgetDailyVerse[];
  /** Verse of the Day, one per day ahead (days whose text couldn't be fetched
   *  are left out; the widget shows Home's verse on those days). */
  votd: WidgetDailyVerse[];
  /** Set from the Bible reader, for widgets on "Chosen in Selah". */
  chosen: { lock?: WidgetVerse; home?: WidgetVerse };
  saved: WidgetSavedVerse[];
  journey: WidgetJourneyEntry[];
  lastRead: { reference: string; short: string; link: string } | null;
};

/** Map key for a Verse of the Day's text. */
export function votdKey(ref: VotdRef): string {
  return `${ref.bookId} ${ref.chapter}:${ref.verse}`;
}

/** The Verse of the Day references the next snapshot needs, without repeats. */
export function votdRefsAhead(now: Date): VotdRef[] {
  const out = new Map<string, VotdRef>();
  for (let i = 0; i < WIDGET_VOTD_DAYS; i++) {
    const ref = verseOfTheDay(plusDays(now, i));
    out.set(votdKey(ref), ref);
  }
  return [...out.values()];
}

export type JourneySuggestionSummary = { title: string; subtitle: string };

export function localDateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function plusDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);
}

// Verse text only: the widget wraps it in “…” itself, so it is prepared the
// same way as the app's own verse cards (see lib/quoteVerse).
function clean(text: string): string {
  return verseForQuoting(text.replace(/\s+/g, ' '));
}

// Short book names for the round "Continue reading" widget, which has room for
// about eight characters ("1 Cor 13"). Anything not listed is short already.
const SHORT_BOOK: Record<string, string> = {
  genesis: 'Gen', exodus: 'Exod', leviticus: 'Lev', numbers: 'Num', deuteronomy: 'Deut',
  joshua: 'Josh', judges: 'Judg', '1+samuel': '1 Sam', '2+samuel': '2 Sam',
  '1+kings': '1 Kgs', '2+kings': '2 Kgs', '1+chronicles': '1 Chr', '2+chronicles': '2 Chr',
  nehemiah: 'Neh', esther: 'Esth', psalms: 'Ps', proverbs: 'Prov', ecclesiastes: 'Eccl',
  'song+of+solomon': 'Song', isaiah: 'Isa', jeremiah: 'Jer', lamentations: 'Lam',
  ezekiel: 'Ezek', daniel: 'Dan', obadiah: 'Obad', habakkuk: 'Hab', zephaniah: 'Zeph',
  haggai: 'Hag', zechariah: 'Zech', malachi: 'Mal', matthew: 'Matt', romans: 'Rom',
  '1+corinthians': '1 Cor', '2+corinthians': '2 Cor', galatians: 'Gal', ephesians: 'Eph',
  philippians: 'Phil', colossians: 'Col', '1+thessalonians': '1 Thess',
  '2+thessalonians': '2 Thess', '1+timothy': '1 Tim', '2+timothy': '2 Tim',
  philemon: 'Phlm', hebrews: 'Heb', james: 'Jas', '1+peter': '1 Pet', '2+peter': '2 Pet',
  revelation: 'Rev',
};

// The Home JourneyCard's content for `now`, state for state (see
// components/JourneyCard.tsx). The widget never shows the busy state.
export function buildJourneyCard(args: {
  journey: Journey | null;
  hasHistory: boolean;
  suggestion: JourneySuggestionSummary | null;
  now: Date;
}): WidgetJourneyCard {
  const { journey, hasHistory, suggestion, now } = args;

  if (journey && journey.days.length > 0) {
    const total = journey.days.length;
    const done = completedCount(journey);
    const sealed = daySealedToday(journey, now);
    if (sealed) {
      const next = journey.days[currentDayIndex(journey)];
      const hook = next?.hook?.trim();
      return {
        kind: 'rest',
        eyebrow: `DAY ${sealed.index + 1} OF ${total} COMPLETE`,
        title: 'Until tomorrow',
        ...(hook ? { body: hook } : {}),
        meta: `DAY ${sealed.index + 1} OF ${total}`,
        dayNumber: sealed.index + 1,
        totalDays: total,
        completedDays: done,
        link: widgetLinks.home(),
      };
    }
    const idx = currentDayIndex(journey);
    const day = journey.days[idx];
    return {
      kind: 'active',
      eyebrow: journey.title?.trim() ? journey.title.trim().toUpperCase() : 'YOUR JOURNEY',
      title: day.theme,
      meta: `DAY ${idx + 1} OF ${total}`,
      reference: dayReference(day).toUpperCase(),
      cta: done === 0 ? 'Continue your reading' : 'Continue reading',
      dayNumber: idx + 1,
      totalDays: total,
      completedDays: done,
      link: widgetLinks.journey(idx),
    };
  }

  const eyebrow = hasHistory ? 'CONTINUE YOUR PATH' : 'START HERE';
  if (suggestion) {
    return {
      kind: 'next',
      eyebrow,
      title: suggestion.title,
      body: suggestion.subtitle,
      cta: 'Begin this journey',
      // Beginning a plan runs app logic (the Home card's Begin), so the tap
      // lands on Home with that card, rather than starting anything itself.
      link: widgetLinks.home(),
    };
  }
  return {
    kind: 'invite',
    eyebrow,
    title: hasHistory ? 'Ready for what’s next' : 'Your daily reading',
    body: hasHistory
      ? 'Pick a path or shape your own — a little each day.'
      : 'A short, guided Bible reading each day, with space to reflect — shaped around whatever you’re walking through.',
    cta: hasHistory ? 'Begin the next journey' : 'Choose your reading',
    link: widgetLinks.journeyNew(),
  };
}

export function buildWidgetSnapshot(args: {
  now: Date;
  highlights: SavedHighlight[];
  firstNeed: CurrentNeed | undefined;
  /** Curated openers in the reader's translation (the scheduler's resolveStarterVerses). */
  starters?: Record<CurrentNeed, ReturnVerse>;
  journey: Journey | null;
  hasHistory: boolean;
  suggestion: JourneySuggestionSummary | null;
  lastRead: { bookId: string; chapter: number } | null;
  /** Verse of the Day texts in the reader's translation, keyed by votdKey. */
  votdTexts?: ReadonlyMap<string, string>;
  chosen?: { lock?: WidgetChosenInput; home?: WidgetChosenInput };
}): WidgetSnapshot {
  const { now, highlights, firstNeed, starters, journey, hasHistory, suggestion, lastRead } = args;
  const today = plusDays(now, 0);

  // Each day's entry is exactly what Home's verse card will show that day: the
  // card asks pickReturnVerse for offset 0 on its own date (noon), so do the same.
  const days: WidgetDailyVerse[] = [];
  for (let i = 0; i < WIDGET_VERSE_DAYS; i++) {
    const date = plusDays(today, i);
    const v = pickReturnVerse(highlights, firstNeed, 0, date, starters);
    if (!v || v.verseText.trim() === '') continue;
    days.push({
      date: localDateKey(date),
      label: returnVerseEyebrow(v, highlights),
      text: clean(v.verseText),
      reference: verseReference(v),
      link: widgetLinks.verse(v),
    });
  }

  const saved: WidgetSavedVerse[] = highlights
    .filter(h => h.verseText.trim() !== '' && clean(h.verseText).length <= WIDGET_VERSE_MAX_CHARS)
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_SAVED)
    .map(h => ({
      id: h.id,
      text: clean(h.verseText),
      reference: verseReference(h),
      link: widgetLinks.verse(h),
    }));

  const votd: WidgetDailyVerse[] = [];
  for (let i = 0; i < WIDGET_VOTD_DAYS; i++) {
    const date = plusDays(today, i);
    const ref = verseOfTheDay(date);
    const text = args.votdTexts?.get(votdKey(ref));
    if (!text?.trim()) continue;
    votd.push({
      date: localDateKey(date),
      label: 'VERSE OF THE DAY',
      text: clean(text),
      reference: `${bookName(ref.bookId)} ${ref.chapter}:${ref.verse}`,
      link: widgetLinks.verse(ref),
    });
  }

  const chosenVerse = (v: WidgetChosenInput | undefined): WidgetVerse | undefined => {
    const full = v ? clean(v.text) : '';
    const text = full.length > CHOSEN_MAX_CHARS ? `${full.slice(0, CHOSEN_MAX_CHARS).trimEnd()}…` : full;
    if (!v || !text) return undefined;
    return { text, reference: verseReference({ ...v, verseText: v.text }), link: widgetLinks.verse(v) };
  };
  const chosenLock = chosenVerse(args.chosen?.lock);
  const chosenHome = chosenVerse(args.chosen?.home);

  // Today's card, plus the card a sealed day turns into at local midnight (the
  // Home card flips then too — see daySealedToday). A finished plan has no
  // "tomorrow" day to invite, so it keeps today's card until the app runs.
  const journeyEntries: WidgetJourneyEntry[] = [
    { from: localDateKey(today), card: buildJourneyCard({ journey, hasHistory, suggestion, now }) },
  ];
  if (journey && daySealedToday(journey, now) && !isJourneyComplete(journey)) {
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 0, 0, 1);
    journeyEntries.push({
      from: localDateKey(tomorrow),
      card: buildJourneyCard({ journey, hasHistory, suggestion, now: tomorrow }),
    });
  }

  const book = lastRead ? BIBLE_BOOKS.find(b => b.id === lastRead.bookId) : undefined;
  return {
    v: WIDGET_SNAPSHOT_VERSION,
    writtenAt: now.getTime(),
    days,
    votd,
    chosen: { ...(chosenLock ? { lock: chosenLock } : {}), ...(chosenHome ? { home: chosenHome } : {}) },
    saved,
    journey: journeyEntries,
    lastRead: lastRead && book
      ? {
          reference: `${book.name} ${lastRead.chapter}`,
          short: `${SHORT_BOOK[book.id] ?? book.name} ${lastRead.chapter}`,
          link: widgetLinks.read(book.id, lastRead.chapter),
        }
      : null,
  };
}
