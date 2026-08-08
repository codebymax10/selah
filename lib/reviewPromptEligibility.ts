import type { Journey } from '@/lib/journey/types';

// Store-review ask gating (pure — RN glue lives in lib/reviewPrompt.ts).
// The OS already throttles how often the sheet APPEARS (iOS: ~3×/year);
// these rules decide when we're willing to ASK: only readers with real
// investment, at most once per quarter, and never on the same seal that
// surfaces the notification pre-prime.

export const REVIEW_MIN_SEALED_DAYS = 3;
export const REVIEW_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;

export function countSealedDays(state: {
  active: Pick<Journey, 'days'> | null;
  history: Pick<Journey, 'days'>[];
}): number {
  const sealed = (journey: Pick<Journey, 'days'>) =>
    journey.days.filter(day => day.completed).length;
  return (state.active ? sealed(state.active) : 0) + state.history.reduce(
    (total, journey) => total + sealed(journey),
    0,
  );
}

export function shouldAskForReview({
  sealedDayCount,
  lastAskedAt,
  now,
  notificationPrimePending,
}: {
  sealedDayCount: number;
  lastAskedAt: number | null;
  now: number;
  notificationPrimePending: boolean;
}): boolean {
  if (notificationPrimePending) return false;
  if (sealedDayCount < REVIEW_MIN_SEALED_DAYS) return false;
  if (lastAskedAt != null && now - lastAskedAt < REVIEW_COOLDOWN_MS) return false;
  return true;
}
