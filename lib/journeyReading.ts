import type { JourneyDayTarget, JourneyReading } from '@/lib/journey/types';

// Cross-screen handoff (same pattern as verseTarget): a journey day sets the
// passage the reader should open in "journey reading" mode, then navigates to
// the pushed reader, which consumes it on focus. While the session is live the
// reader shows a floating Done / exit bar; Done ticks the day's READ row and
// returns to the day.
export type JourneyReadingSession = {
  journeyId: string;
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
export type JourneyReadingResult = JourneyDayTarget;

let _result: JourneyReadingResult | null = null;

export function setJourneyReadingResult(result: JourneyReadingResult) {
  _result = result;
}

export function consumeJourneyReadingResult(): JourneyReadingResult | null {
  const r = _result;
  _result = null;
  return r;
}

export function peekJourneyReading(): JourneyReadingSession | null {
  return _session;
}

export function isJourneyReadingChapter(
  session: JourneyReadingSession | null,
  location: { bookId: string; chapter: number },
): boolean {
  return !!session && session.passage.bookId === location.bookId &&
    session.passage.chapter === location.chapter;
}

// Missing verseEnd means read through the chapter, not just verseStart. The
// range is UI-only; filtering the loaded verses resolves its open upper bound.
export function journeyReadingRange(passage: JourneyReading): { start: number; end: number } {
  return { start: passage.verseStart, end: passage.verseEnd ?? Number.POSITIVE_INFINITY };
}
