// The reading streak (pure: no React Native, so the scheduler and tests can use
// it). A day counts when the reader actually did the day's thing: sealed a
// journey day or finished a road quiz or detour. Opening the app no longer
// counts, except for days before READING_STREAK_SINCE, so nobody's existing
// streak resets the day this shipped.
//
// One free rest day a week: a single missed day inside a run is covered if no
// other rest day was used in the 6 days after it, so one off day doesn't wipe
// out a long streak. A rest day keeps the streak but doesn't add to it.

import type { Journey } from '@/lib/journey/types';

/** Days before this one count from the old "opened the app" log. */
// Late enough that Android users who update after Play review + staged rollout
// still have their old-build opens counted.
export const READING_STREAK_SINCE = '2026-12-01';
const REST_WINDOW = 7;

export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function shift(key: string, days: number): string {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + days);
  return dayKey(d);
}

type JourneyLike = Pick<Journey, 'days'> | null | undefined;

/** Every local day the reader sealed a journey day or finished a road stop. */
export function readingDayKeys(args: {
  journeys: JourneyLike[];
  stopsDone?: Readonly<Record<string, number>>;
  openedDays?: Iterable<string>;
}): Set<string> {
  const days = new Set<string>();
  for (const journey of args.journeys) {
    for (const day of journey?.days ?? []) {
      if (day.completed && day.completedAt) days.add(dayKey(new Date(day.completedAt)));
    }
  }
  for (const at of Object.values(args.stopsDone ?? {})) {
    if (Number.isFinite(at) && at > 0) days.add(dayKey(new Date(at)));
  }
  for (const key of args.openedDays ?? []) {
    if (key < READING_STREAK_SINCE) days.add(key);
  }
  return days;
}

export type Streak = {
  /** Days read in the current run (rest days hold it, they don't add). */
  current: number;
  longest: number;
  /** Total days read, ever. */
  total: number;
  readToday: boolean;
  /** Missed days that a rest day covered, in any run. */
  restDays: Set<string>;
  /** If today ends unread, a rest day would still cover it. */
  restAvailableToday: boolean;
};

/**
 * Walk a run backwards from `end`, covering single gaps with rest days.
 * Returns the days read and the rest days used.
 */
function runEndingAt(days: Set<string>, end: string, heldRests: string[] = []): { count: number; rests: string[] } {
  let count = 0;
  const rests: string[] = [...heldRests];
  let cursor = end;
  for (;;) {
    if (days.has(cursor)) {
      count += 1;
      cursor = shift(cursor, -1);
      continue;
    }
    // A single missed day, with a read day on each side, and no other rest
    // day within the week after it.
    const before = shift(cursor, -1);
    const recentRest = rests.some(r => r <= shift(cursor, REST_WINDOW - 1) && r > cursor);
    if ((count > 0 || heldRests.length > 0) && days.has(before) && !recentRest) {
      rests.push(cursor);
      cursor = before;
      continue;
    }
    return { count, rests };
  }
}

export function computeStreak(days: Set<string>, today: string): Streak {
  const readToday = days.has(today);
  const yesterday = shift(today, -1);

  // The run is alive if today or yesterday was read, or yesterday is
  // coverable as a rest day (read the day before, no rest used this week).
  let current = 0;
  let restDays: string[] = [];
  if (readToday) {
    ({ count: current, rests: restDays } = runEndingAt(days, today));
  } else if (days.has(yesterday)) {
    ({ count: current, rests: restDays } = runEndingAt(days, yesterday));
  } else if (days.has(shift(today, -2))) {
    // Yesterday is held as the rest day (the newest gap always gets it), so
    // the walk back can't spend another one in the same week.
    ({ count: current, rests: restDays } = runEndingAt(days, shift(today, -2), [yesterday]));
  }

  // Longest: the best run ending on any read day (a run is scored from its
  // last day, so only check days whose next day isn't read).
  let longest = current;
  const allRests = new Set(restDays);
  for (const key of days) {
    if (days.has(shift(key, 1))) continue;
    const run = runEndingAt(days, key);
    run.rests.forEach(r => allRests.add(r));
    if (run.count > longest) longest = run.count;
  }

  // Would a rest day cover today if it ends unread? Only if yesterday was
  // read and no rest day was used in the past week.
  const restAvailableToday = !readToday && days.has(yesterday) &&
    !restDays.some(r => r > shift(today, -REST_WINDOW));

  return { current, longest, total: days.size, readToday, restDays: allRests, restAvailableToday };
}

/** The streak as it will read once today is sealed. */
export function streakAfterReadingToday(days: Set<string>, today: string): number {
  if (days.has(today)) return computeStreak(days, today).current;
  return computeStreak(new Set([...days, today]), today).current;
}
