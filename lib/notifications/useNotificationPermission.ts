import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { hasNotificationPermission } from '@/lib/notifications/scheduler';

// This device's OS notification permission, re-read whenever the app returns
// to the foreground (the reader may have flipped it in Settings). null = not
// known yet.
export function useNotificationPermission(): [boolean | null, () => Promise<void>] {
  const [granted, setGranted] = useState<boolean | null>(null);
  const refresh = useCallback(async () => {
    try {
      setGranted(await hasNotificationPermission());
    } catch {
      // Unknown stays unknown — never guess "denied" and hide a working setting.
    }
  }, []);
  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  return [granted, refresh];
}

export { effectiveNotificationPreference } from '@/lib/notifications/optIn';
