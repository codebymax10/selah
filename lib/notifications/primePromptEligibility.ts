export type NotificationValueMoment =
  | 'journey_day_completed'
  | 'explanation_closed'
  | 'ask_answer_left'
  | 'highlight_saved'
  | 'note_saved';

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
    (moment !== 'journey_day_completed' || pathname === '/');
}
