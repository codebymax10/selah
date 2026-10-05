// Who sees Home's "Selah on your Home Screen" card, and when (see useWidgetIntro).
// Readers from before the widgets shipped see it on their first open of this
// build; a new reader only once the app is part of their days — widgets help
// most with the daily habit, and day one already has enough to take in.

export type WidgetIntroCohort = 'existing' | 'new';
export type WidgetIntroState = { cohort: WidgetIntroCohort; done: boolean };

/** Days of use a new reader has before the card appears. */
export const WIDGET_INTRO_NEW_READER_DAYS = 3;

/** Decided once, the first time this build runs for the reader: any active day
 *  before today means they were reading before the widgets shipped. Day keys
 *  are local YYYY-MM-DD, so they compare as strings. */
export function widgetIntroCohort(activeDays: Iterable<string>, today: string): WidgetIntroCohort {
  for (const day of activeDays) if (day < today) return 'existing';
  return 'new';
}

/** `done` = closed, walked through, or a widget is already installed — never again. */
export function shouldShowWidgetIntro(state: WidgetIntroState | null, activeDayCount: number): boolean {
  if (!state || state.done) return false;
  return state.cohort === 'existing' || activeDayCount >= WIDGET_INTRO_NEW_READER_DAYS;
}
