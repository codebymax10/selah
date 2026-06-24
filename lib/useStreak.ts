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

// Local-day key (YYYY-MM-DD). Exported so the streak detail UI can test whether
// a given calendar day is in the active set.
export function dayKey(d: Date): string {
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

// The longest consecutive run anywhere in the recorded history. Walks forward
// only from each run's first day (the day before is absent), so the whole set
// is scanned once. Noon avoids any DST midnight ambiguity.
function computeLongest(days: Set<string>): number {
  let longest = 0;
  for (const key of days) {
    const start = new Date(`${key}T12:00:00`);
    const before = new Date(start);
    before.setDate(before.getDate() - 1);
    if (days.has(dayKey(before))) continue; // not the first day of its run
    let run = 0;
    const cursor = new Date(start);
    while (days.has(dayKey(cursor))) {
      run += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    if (run > longest) longest = run;
  }
  return longest;
}

export type StreakDetails = {
  current: number; // consecutive days ending today (or yesterday)
  longest: number; // best run ever
  total: number; // total distinct active days
  activeDays: Set<string>; // every active day key, for the calendar strip
};

// Marks today as active on mount and returns the recorded active-day keys.
function useActiveDayLog(): string[] {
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

  return logged;
}

// The full streak picture: merges the active-day log with past activity
// timestamps (saves, reflections, insights, asks) and derives every stat the
// home pill and the detail modal need.
export function useStreakDetails(activityTimestamps: number[]): StreakDetails {
  const logged = useActiveDayLog();

  return useMemo(() => {
    const days = new Set(logged);
    for (const ts of activityTimestamps) days.add(dayKey(new Date(ts)));
    return {
      current: computeStreak(days),
      longest: computeLongest(days),
      total: days.size,
      activeDays: days,
    };
  }, [logged, activityTimestamps]);
}

// Current streak in days only — the home pill's number.
export function useStreak(activityTimestamps: number[]): number {
  return useStreakDetails(activityTimestamps).current;
}
