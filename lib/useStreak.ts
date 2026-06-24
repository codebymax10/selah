import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { scopedStorageKey } from '@/lib/localDataScope';

const KEY = 'selah_active_days_v1';
const CAP = 400;

// Wipe the activity log (used when permanently deleting an account, so no
// engagement history lingers on the device).
export async function clearStreakData() {
  await AsyncStorage.removeItem(scopedStorageKey(KEY)).catch(() => {});
}

function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

// Consecutive active days ending today — or yesterday, so the streak doesn't
// read as broken before the day's first visit.
function computeStreak(days: Set<string>): number {
  const cursor = new Date();
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// Marks today as active on mount, merges past activity timestamps (saves,
// reflections, insights, asks), and returns the current streak in days.
export function useStreak(activityTimestamps: number[]): number {
  const [logged, setLogged] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const storageKey = scopedStorageKey(KEY);
      let log: string[] = [];
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) log = JSON.parse(raw);
      } catch {}
      if (!Array.isArray(log)) log = [];
      const today = dayKey(new Date());
      if (!log.includes(today)) {
        log = [...log, today].slice(-CAP);
        AsyncStorage.setItem(storageKey, JSON.stringify(log)).catch(() => {});
      }
      if (!cancelled) setLogged(log);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => {
    const days = new Set(logged);
    for (const ts of activityTimestamps) days.add(dayKey(new Date(ts)));
    return computeStreak(days);
  }, [logged, activityTimestamps]);
}
