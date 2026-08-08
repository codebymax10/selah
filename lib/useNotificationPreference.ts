import { useCallback, useEffect, useState } from 'react';
import {
  readNotificationPreferenceData,
  subscribeLocalData,
  writeNotificationPreferenceData,
} from '@/lib/localDataStore';
import { syncLocalPreferences } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';

export type NotificationPreference = 'off' | 'daily';

const DEFAULT: NotificationPreference = 'off';
const listeners = new Set<(preference: NotificationPreference) => void>();

export function useNotificationPreference(): [
  NotificationPreference,
  (preference: NotificationPreference) => void,
] {
  const { user, isSignedIn } = useAuth();
  const [preference, setPreferenceState] = useState<NotificationPreference>(DEFAULT);

  useEffect(() => {
    listeners.add(setPreferenceState);
    return () => {
      listeners.delete(setPreferenceState);
    };
  }, []);

  const setPreference = useCallback((next: NotificationPreference) => {
    // Keep hook consumers responsive immediately, then notify the shared local
    // data bus after the write commits. NotificationGate listens to that event
    // and rebuilds (or clears) the native alarm queue without waiting for the
    // next foreground transition.
    writeNotificationPreferenceData(next, true)
      .then(() => {
        if (user && isSignedIn) syncLocalPreferences(user.id);
      })
      .catch(() => {});
    listeners.forEach(listener => listener(next));
  }, [user, isSignedIn]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readNotificationPreferenceData();
      if (!mounted) return;
      listeners.forEach(listener => listener(next));
    };
    refresh();
    const unsubscribe = subscribeLocalData('notificationPreference', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return [preference, setPreference];
}
