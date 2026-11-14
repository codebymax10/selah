import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import { track } from '@/lib/analytics';
import type { Journey } from '@/lib/journey/types';
import { readNotificationPreferenceData } from '@/lib/localDataStore';
import { isNotificationPrimeBusy } from '@/lib/notifications/primeBusy';
import { hasSeenPrimePrompt } from '@/lib/notifications/primePrompt';
import { countSealedDays, shouldAskForReview } from '@/lib/reviewPromptEligibility';

// The native "rate Selah" sheet, requested as a journey-day seal lands. All
// gating lives in reviewPromptEligibility; this is the device glue. Fire and
// forget from the seal path — a failed ask must never touch the ceremony.
//
// Device-level key, deliberately OUTSIDE the scoped local data: how recently
// this DEVICE asked shouldn't reset on sign-out or account switches.
const ASKED_AT_KEY = 'selah_review_asked_at_v1';

export async function maybeAskForReview(state: {
  active: Pick<Journey, 'days'> | null;
  history: Pick<Journey, 'days'>[];
}): Promise<void> {
  try {
    const sealedDayCount = countSealedDays(state);
    const [storedAskedAt, preference, primeSeen] = await Promise.all([
      AsyncStorage.getItem(ASKED_AT_KEY),
      readNotificationPreferenceData(),
      hasSeenPrimePrompt(),
    ]);
    const parsedAskedAt = storedAskedAt == null ? NaN : Number(storedAskedAt);
    if (
      !shouldAskForReview({
        sealedDayCount,
        lastAskedAt: Number.isFinite(parsedAskedAt) ? parsedAskedAt : null,
        now: Date.now(),
        // This same seal is about to surface the notification invitation on
        // Home — don't stack a second system ask on one celebration.
        notificationPrimePending: preference === 'off' && !primeSeen,
      })
    ) {
      return;
    }
    if (!(await StoreReview.isAvailableAsync())) return;
    // Record BEFORE requesting: if the call throws or the OS silently
    // suppresses the sheet, under-asking beats re-asking every seal.
    await AsyncStorage.setItem(ASKED_AT_KEY, String(Date.now()));
    track('review_prompt_requested', { sealed_days: sealedDayCount });
    await StoreReview.requestReview();
  } catch {
    // best-effort
  }
}

// A peak seal queues the ask; Home asks once it's on screen (straight after
// the seal, or after the quiz that follows it), so the sheet never covers the
// ceremony or the game. Only the latest queued state is kept.
let queued: Parameters<typeof maybeAskForReview>[0] | null = null;

export function queueReviewAsk(state: Parameters<typeof maybeAskForReview>[0]) {
  queued = state;
}

export function flushQueuedReviewAsk() {
  if (!queued) return;
  const state = queued;
  queued = null;
  // One celebration gets one ask: with an invitation up, wait for the next peak.
  if (isNotificationPrimeBusy()) return;
  void maybeAskForReview(state);
}
