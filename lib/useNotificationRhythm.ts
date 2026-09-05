import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import { useCallback, useEffect, useState } from 'react';
import {
  readNotificationRhythmData,
  subscribeLocalData,
  writeNotificationRhythmData,
} from '@/lib/localDataStore';

// When the daily notification lands. Coarse on purpose — the reader chooses a
// rhythm ("mornings" / "evenings"), not a precise clock time; the scheduler adds
// a few minutes of organic jitter within the window so it never feels like an
// alarm going off at 08:00:00 every day. Device-local; not synced.
export type NotificationRhythm = 'morning' | 'evening';

const DEFAULT: NotificationRhythm = 'morning';
const listeners = new Set<(rhythm: NotificationRhythm) => void>();

export function useNotificationRhythm(): [
  NotificationRhythm,
  (rhythm: NotificationRhythm) => void,
] {
  const isCurrent = useLocalDataOwner();
  const [rhythm, setRhythmState] = useState<NotificationRhythm>(DEFAULT);

  useEffect(() => {
    listeners.add(setRhythmState);
    return () => {
      listeners.delete(setRhythmState);
    };
  }, [isCurrent]);

  const setRhythm = useCallback((next: NotificationRhythm) => {
    // NotificationGate subscribes to this write event and immediately rebuilds
    // the queued alarms at the newly selected time of day.
    if (!isCurrent()) return;
    writeNotificationRhythmData(next, true).catch(() => {});
    listeners.forEach(listener => listener(next));
  }, [isCurrent]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readNotificationRhythmData();
      if (!mounted || !isCurrent()) return;
      listeners.forEach(listener => listener(next));
    };
    refresh();
    const unsubscribe = subscribeLocalData('notificationRhythm', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isCurrent]);

  return [rhythm, setRhythm];
}
