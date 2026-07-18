export type NotificationValueSnapshot = {
  highlights: number;
  completedJourneyDays: number;
};

export function hasNewNotificationValueMoment(
  previous: NotificationValueSnapshot,
  current: NotificationValueSnapshot,
): boolean {
  return (
    current.highlights > previous.highlights ||
    current.completedJourneyDays > previous.completedJourneyDays
  );
}

export function shouldOfferNotificationPrime({
  preference,
  hasInvested,
  homeFocused,
  homeEngaged,
  newValueMoment,
  hasSeen,
}: {
  preference: 'off' | 'daily';
  hasInvested: boolean;
  homeFocused: boolean;
  homeEngaged: boolean;
  newValueMoment: boolean;
  hasSeen: boolean;
}): boolean {
  return (
    preference === 'off' &&
    hasInvested &&
    homeFocused &&
    (homeEngaged || newValueMoment) &&
    !hasSeen
  );
}
