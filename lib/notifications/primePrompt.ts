import AsyncStorage from '@react-native-async-storage/async-storage';

// One-time gate for the warm "enable notifications" invitation. We only ever ask
// once, after the reader has felt some value — so this records that we've asked,
// independent of whether they said yes. (On failure we report "seen" so a flaky
// read never re-nags.)
const SEEN_KEY = 'selah_notif_prime_seen_v1';

export async function hasSeenPrimePrompt(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(SEEN_KEY)) === 'true';
  } catch {
    return true;
  }
}

export async function markPrimePromptSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(SEEN_KEY, 'true');
  } catch {
    // best-effort
  }
}

// One second chance: a reader who tapped "Not now" on our own sheet (so the
// OS prompt was never shown and can still appear) is asked once more, right
// after their next finished day (it waited for a 3-day streak until Nov 26,
// 2026), or on leaving Day 1 unfinished. Never a third time.
const DECLINED_KEY = 'selah_notif_prime_declined_v1';
const REASKED_KEY = 'selah_notif_prime_reasked_v1';

export async function markPrimePromptDeclined(): Promise<void> {
  try {
    await AsyncStorage.setItem(DECLINED_KEY, 'true');
  } catch {
    // best-effort
  }
}

export async function markPrimePromptReasked(): Promise<void> {
  try {
    await AsyncStorage.setItem(REASKED_KEY, 'true');
  } catch {
    // best-effort
  }
}

/** Whether the sheet may show now, and whether this showing is the re-ask. */
export async function primePromptAvailability(args: {
  moment: string | null;
  streak: number;
}): Promise<{ available: boolean; reask: boolean }> {
  try {
    const [seen, declined, reasked] = await Promise.all([
      AsyncStorage.getItem(SEEN_KEY),
      AsyncStorage.getItem(DECLINED_KEY),
      AsyncStorage.getItem(REASKED_KEY),
    ]);
    if (seen !== 'true') return { available: true, reask: false };
    // Leaving Day 1 unfinished ("Save your place?") may also be the second
    // ask: it is the moment a reminder helps most. Still never a third.
    const reask = declined === 'true' && reasked !== 'true' &&
      (args.moment === 'journey_day_completed' || args.moment === 'day_one_left');
    return { available: reask, reask };
  } catch {
    return { available: false, reask: false };
  }
}
