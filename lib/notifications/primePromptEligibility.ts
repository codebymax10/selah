export type NotificationValueMoment =
  | 'journey_day_completed'
  | 'explanation_closed'
  | 'ask_answer_left'
  | 'highlight_saved'
  | 'note_saved'
  // Left Day 1 of a journey before finishing it: "Save your place?", shown on Home.
  | 'day_one_left';

// Moments raised on the journey day screen are offered back on Home.
const HOME_ONLY: ReadonlySet<NotificationValueMoment> = new Set(['journey_day_completed', 'day_one_left']);

export function shouldOfferNotificationPrime({
  preference,
  moment,
  pathname,
  appReady,
  appActive,
  hasSeen,
}: {
  preference: 'off' | 'daily';
  moment: NotificationValueMoment | null;
  pathname: string;
  appReady: boolean;
  appActive: boolean;
  hasSeen: boolean;
}): boolean {
  return preference === 'off' && moment !== null && appReady && appActive && !hasSeen &&
    (!HOME_ONLY.has(moment) || pathname === '/');
}
