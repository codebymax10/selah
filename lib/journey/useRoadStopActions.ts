import { useCallback } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { markRoadStopDone, markRoadStopPassageRead } from '@/lib/journey/roadStops';
import { scheduleUserDataSync } from '@/lib/userDataSync';

// The reader's own road-stop edits (a quiz finished, a detour done, a detour
// passage ticked). Each one is saved on the device first, then pushed to the
// account's cloud copy, like a highlight. Guests stay device-local until they
// make an account. Kept apart from roadStops.ts so the store never imports the
// sync module (which imports the store).
export function useRoadStopActions() {
  const { user, isSignedIn } = useAuth();
  const userId = isSignedIn ? user?.id ?? null : null;

  const markDone = useCallback(async (key: string) => {
    await markRoadStopDone(key);
    if (userId) scheduleUserDataSync(userId);
  }, [userId]);

  const markPassageRead = useCallback(async (key: string, passageKey: string) => {
    await markRoadStopPassageRead(key, passageKey);
    if (userId) scheduleUserDataSync(userId);
  }, [userId]);

  return { markDone, markPassageRead };
}
