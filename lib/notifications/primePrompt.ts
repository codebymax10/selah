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
