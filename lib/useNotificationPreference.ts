import { Platform, Settings } from 'react-native';
import { useCallback, useEffect, useState } from 'react';

export type NotificationPreference = 'off' | 'daily' | 'weekly';

const STORAGE_KEY = 'selah_notification_preference';
const LEGACY_ENABLED_KEY = 'selah_notifications_enabled';
const DEFAULT: NotificationPreference = 'off';
const listeners = new Set<(preference: NotificationPreference) => void>();

function normalizePreference(value: unknown): NotificationPreference | null {
  return value === 'off' || value === 'daily' || value === 'weekly' ? value : null;
}

function readPreference(): NotificationPreference {
  if (Platform.OS !== 'ios') return DEFAULT;
  const saved = normalizePreference(Settings.get(STORAGE_KEY));
  if (saved) return saved;
  return Settings.get(LEGACY_ENABLED_KEY) === true ? 'daily' : DEFAULT;
}

export function useNotificationPreference(): [
  NotificationPreference,
  (preference: NotificationPreference) => void,
] {
  const [preference, setPreferenceState] = useState<NotificationPreference>(readPreference);

  useEffect(() => {
    listeners.add(setPreferenceState);
    return () => {
      listeners.delete(setPreferenceState);
    };
  }, []);

  const setPreference = useCallback((next: NotificationPreference) => {
    if (Platform.OS === 'ios') Settings.set({ [STORAGE_KEY]: next });
    listeners.forEach(listener => listener(next));
  }, []);

  return [preference, setPreference];
}
