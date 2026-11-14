import { useCallback } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { setPersonProperties } from '@/lib/analytics';
import { markRoadStopDone, markRoadStopPassageRead, readRoadStops } from '@/lib/journey/roadStops';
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
    // Counted from the saved copy, not a screen's hook state, which can still
    // be empty right after a cold open.
    const saved = await readRoadStops();
    setPersonProperties({ road_stops_done: Object.keys(saved.done).length });
  }, [userId]);

  const markPassageRead = useCallback(async (key: string, passageKey: string) => {
    await markRoadStopPassageRead(key, passageKey);
    if (userId) scheduleUserDataSync(userId);
  }, [userId]);

  return { markDone, markPassageRead };
}
