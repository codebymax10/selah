import type { Translation } from '@/constants/BibleBooks';
import type { CurrentNeed, ExperienceLevel, JoinReason } from '@/lib/useOnboardingProfile';

// The plan's hand in the text: when a day's passage is opened from its READ
// rows, each mark lights ONE phrase of a verse (a soft gilt band, distinct from
// the reader's own highlight colors) and sets one short italic line beneath
// the verse. Hand-written on starters, only for the phrases the devotional
// actually points at; never a note per verse. `phrase` is matched against the
// verse text word-by-word in whatever translation is open — if the wording
// differs there, the band is skipped and the note still shows.
export type JourneyMark = {
  verse: number;
  phrase?: string;
  note: string;
};

// An extra passage behind a day's chapter — the reader opens it from the day's
// READ rows. The day's own passage (bookId… on JourneyDay) is always the first
// row; these follow it. `note` is one bare line saying why it belongs.
export type JourneyReading = {
  bookId: string;
  bookName: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  note?: string;
  marks?: JourneyMark[];
};

// A single day of a journey. The plan skeleton (theme + canonical reference) is
// produced once at generation time and validated against BibleBooks. The
// `explanation` and `reflection` are filled in lazily the first time the day is
// opened, then cached so re-reads are instant, free, and offline-friendly.
export type JourneyDay = {
  /** 0-based order within the journey. */
  index: number;
  /** Short human title for the day, e.g. "God's promise to Abraham". */
  theme: string;
  /** Canonical BibleBooks id (URL-safe), e.g. "1+corinthians". */
  bookId: string;
  /** Display name, e.g. "1 Corinthians". */
  bookName: string;
  chapter: number;
  /** 1-based first verse of the focused passage. */
  verseStart: number;
  /** Inclusive last verse. Absent → read to the end of the chapter. */
  verseEnd?: number;
  completed: boolean;
  completedAt?: number;
  /** Cached devotional teaching, generated on first open. Pre-authored
   *  for flagship (starter) plans, so those days are instant and offline. */
  explanation?: string;
  /** Optional saved reflection (also mirrored into the Library). `response` is the
   *  companion's one-line close acknowledging the reader's answer. */
  reflection?: { questions: string[]; answers: string[]; response?: string };
  /** Cached prayer for the day, generated on first tap of "Pray about this", so it
   *  is still here when the reader returns (and when re-reading a finished plan). */
  prayer?: string;
  /** One-line teaser for THIS day, shown the evening before (seal ceremony, the
   *  home card's rest state, and the daily notification) so finishing a day opens
   *  tomorrow's loop instead of closing it. Hand-written on starters, generated
   *  with the plan on custom journeys; absent on older plans — every surface
   *  falls back gracefully. */
  hook?: string;
  /** Legacy: the "sit with it" question that once closed a day. Removed Sep 6
   *  2026 (every day now ends on its own last line); older plans may still
   *  carry one and the starter refresh clears it. Never rendered. */
  pause?: string;
  /** The plan's marks on the day's own passage (see JourneyMark). */
  marks?: JourneyMark[];
  /** Book journeys only (one whole chapter a day, read in order): a one-line
   *  "previously" that picks up yesterday's thread, absent on Day 1. */
  recap?: string;
  /** Book journeys only: the guide's few sentences BEFORE the chapter — who,
   *  where, what to watch for. On a book day `explanation` is the guide's
   *  wrap-up, shown below the chapter's READ row. */
  intro?: string;
  /** Book journeys only: a question offered under the wrap-up as a one-tap
   *  question for Ask (hand-written on starters). */
  ask?: string;
  /** Extra passages behind the chapter (hand-picked on starters). */
  readings?: JourneyReading[];
  /** passageReadKey() of every passage the reader has finished in the sheet. */
  readDone?: string[];
};

// The generation inputs captured at creation, so "graduate to the next journey"
// can build on the same profile plus what the reader just finished.
export type JourneyBasis = {
  reason: JoinReason;
  experience: ExperienceLevel;
  needs: CurrentNeed[];
};

export type Journey = {
  id: string;
  title: string;
  /** One-line description of the arc. */
  subtitle: string;
  /** Key of the pre-authored starter this was built from; absent on custom (AI)
   *  journeys. Lets the completion moment skip already-finished starters when
   *  suggesting what to read next. */
  starterKey?: string;
  /** Catalogue version last checked, including old editions preserved for reader activity. */
  starterRefreshVersion?: number;
  createdAt: number;
  completedAt?: number;
  days: JourneyDay[];
  /** Translation the passages are read in (matches the reader's at creation). */
  translation: Translation;
  basis: JourneyBasis;
};

export type JourneyDayTarget = {
  journeyId: string;
  dayIndex: number;
  passageKey: string;
};

export type JourneyState = {
  version: 1;
  active: Journey | null;
  /** Completed journeys, newest first. */
  history: Journey[];
  /**
   * Journeys set aside unfinished when the reader switched to another one
   * (Mark paused for a short plan, or the other way round), newest first.
   * Picking one again resumes it with its progress. Omitted when empty, so a
   * state without paused journeys has the same shape older builds wrote.
   */
  paused?: Journey[];
  /** Local mtime, used for last-write-wins against the synced copy. */
  updatedAt: number;
};

export const EMPTY_JOURNEY_STATE: JourneyState = {
  version: 1,
  active: null,
  history: [],
  updatedAt: 0,
};

// ── Derived helpers ─────────────────────────────────────────────────────────

/** A readable reference like "John 3:1-21" or "John 3" for a whole chapter. */
export function dayReference(day: Pick<JourneyDay, 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'>): string {
  const wholeChapter = day.verseStart <= 1 && day.verseEnd == null;
  if (wholeChapter) return `${day.bookName} ${day.chapter}`;
  if (day.verseEnd == null) return `${day.bookName} ${day.chapter}:${day.verseStart} onward`;
  if (day.verseEnd && day.verseEnd > day.verseStart) {
    return `${day.bookName} ${day.chapter}:${day.verseStart}-${day.verseEnd}`;
  }
  return `${day.bookName} ${day.chapter}:${day.verseStart}`;
}

/** Stable key for a passage's read tick. */
export function passageReadKey(p: Pick<JourneyReading, 'bookId' | 'chapter' | 'verseStart' | 'verseEnd'>): string {
  return `${p.bookId}:${p.chapter}:${p.verseStart}-${p.verseEnd ?? ''}`;
}

/** Index of the first incomplete day, or the last day once everything is done. */
export function currentDayIndex(journey: Journey): number {
  const next = journey.days.findIndex(d => !d.completed);
  return next === -1 ? journey.days.length - 1 : next;
}

export function completedCount(journey: Journey): number {
  return journey.days.reduce((n, d) => (d.completed ? n + 1 : n), 0);
}

/** Which Mark a book-mark plan reads: 'ramp' = Mark 1 as four short days
 *  (journeys started from Nov 26, 2026), 'chapters' = the whole-chapter Day 1.
 *  Null for every other plan. Analytics compare the two cohorts by it. */
export function markEdition(journey: Pick<Journey, 'starterKey' | 'days'> | null | undefined): 'ramp' | 'chapters' | null {
  if (journey?.starterKey !== 'book-mark' || journey.days.length === 0) return null;
  return journey.days[0].verseEnd != null ? 'ramp' : 'chapters';
}

/** `{ plan_edition }` for an analytics event on a Mark plan, else nothing. */
export function editionProp(journey: Pick<Journey, 'starterKey' | 'days'> | null | undefined): { plan_edition?: 'ramp' | 'chapters' } {
  const edition = markEdition(journey);
  return edition ? { plan_edition: edition } : {};
}

/** The day reads to the end of its chapter (the next day starts a new one). */
export function dayEndsChapter(journey: Pick<Journey, 'days'>, dayIndex: number): boolean {
  const day = journey.days[dayIndex];
  if (!day) return false;
  const next = journey.days[dayIndex + 1];
  return !(next && next.bookId === day.bookId && next.chapter === day.chapter);
}

export function isJourneyComplete(journey: Journey): boolean {
  return journey.days.length > 0 && journey.days.every(d => d.completed);
}

/** The day sealed on today's local calendar date (latest, if several), or null.
 *  Drives the home card's rest state: sealed today → "done for today", and at
 *  local midnight the card flips back to inviting the next day — derived purely
 *  from completedAt, so it needs no stored schedule and stays right across
 *  devices via sync. */
export function daySealedToday(journey: Journey, now: Date = new Date()): JourneyDay | null {
  let latest: JourneyDay | null = null;
  for (const d of journey.days) {
    if (!d.completed || d.completedAt == null) continue;
    const when = new Date(d.completedAt);
    if (
      when.getFullYear() === now.getFullYear() &&
      when.getMonth() === now.getMonth() &&
      when.getDate() === now.getDate() &&
      (latest?.completedAt ?? 0) < d.completedAt
    ) {
      latest = d;
    }
  }
  return latest;
}
