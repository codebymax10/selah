// Pure, dependency-free day math shared by the notification scheduler and the
// daily-content picker. Deliberately free of any `@/` or native imports so it
// stays unit-testable under `node --test` — the scheduler pulls in
// expo-notifications and dailyContent pulls in journey types, so neither of those
// modules can run outside the app.

/** Day of the year, 1 (Jan 1) … 365/366 (Dec 31). Rotates the resurfaced verse
 *  day to day and seeds the deterministic notification jitter. */
export function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

// Even mid-journey, one morning in five carries a saved verse instead of the
// reading plan, so an active reader gets ~80% plan / ~20% verse rather than the
// journey every single day. 5 → 20%.
//
// The split is keyed to the calendar DATE, not the slot's position in the queue:
// the only ping a daily reader receives is the nearest one (the window rebuilds
// on every foreground), and the nearest slot keeps changing — so a slot-based
// rule would just reinstate the journey each morning. Date-keying makes a given
// morning's kind stable no matter when the window was last rebuilt.
const VERSE_DAY_EVERY = 5;

/** Whether `date` is a saved-verse morning rather than a reading-plan morning. */
export function isVerseDay(date: Date): boolean {
  return dayOfYear(date) % VERSE_DAY_EVERY === 0;
}

// A queued ping's dayOffset doubles as "days since the reader last opened the
// app": the window is rebuilt on every foreground, so a ping that survives to
// fire N days out means N days passed without a return. Offsets 0–1 are the
// on-track next-day nudge; from offset 2 the reader has missed a day, so a
// reading-plan ping shifts to a warm "come back and continue" framing instead of
// repeating the identical "Day N" (the journey day only advances in-app).
export function isReturningPing(dayOffset: number): boolean {
  return dayOffset >= 2;
}
