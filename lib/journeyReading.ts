import type { JourneyReading } from '@/lib/journey/types';

// Cross-screen handoff (same pattern as verseTarget): a journey day sets the
// passage the reader should open in "journey reading" mode, then navigates to
// the Bible tab, which consumes it on focus. While the session is live the
// reader shows a floating Done / exit bar; Done ticks the day's READ row and
// returns to the day.
export type JourneyReadingSession = {
  dayIndex: number;
  passage: JourneyReading;
};

let _session: JourneyReadingSession | null = null;

export function setJourneyReading(session: JourneyReadingSession) {
  _session = session;
}

export function consumeJourneyReading(): JourneyReadingSession | null {
  const s = _session;
  _session = null;
  return s;
}

// The way back: the reader hands the day the passage it finished, and the day
// (whose own journey hook is live and current) records the tick on focus.
export type JourneyReadingResult = { dayIndex: number; passageKey: string };

let _result: JourneyReadingResult | null = null;

export function setJourneyReadingResult(result: JourneyReadingResult) {
  _result = result;
}

export function consumeJourneyReadingResult(): JourneyReadingResult | null {
  const r = _result;
  _result = null;
  return r;
}
