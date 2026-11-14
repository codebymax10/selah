import type { JourneyDaySource } from '@/lib/analytics';

// Where the next journey day open came from, for journey_day_opened's `source`.
// The caller notes it right before navigating and the day screen takes it on
// open. A hand-off instead of a route param keeps every route exactly as it
// was: the widget's navigate() must still land on an already-open day rather
// than stack a copy, and scheduled notifications keep their stored routes.

const MAX_AGE_MS = 10_000;
let pending: { source: JourneyDaySource; at: number } | null = null;

export function noteDayOpenSource(source: JourneyDaySource): void {
  pending = { source, at: Date.now() };
}

/** The noted source, once; 'other' when nothing fresh was noted. */
export function takeDayOpenSource(): JourneyDaySource {
  const noted = pending;
  pending = null;
  return noted && Date.now() - noted.at <= MAX_AGE_MS ? noted.source : 'other';
}
