import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { scopedStorageKey, captureLocalDataOwner } from '@/lib/localDataScope';

const KEY = 'selah_active_days_v1';
const CAP = 400;
let activeDaySnapshot: string[] | null = null;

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

async function readAndMarkActiveDay(today: string): Promise<string[]> {
  const storageKey = scopedStorageKey(KEY);
  let log: string[] = [];
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw) log = JSON.parse(raw);
  } catch {}
  if (!Array.isArray(log)) log = [];
  if (!log.includes(today)) {
    log = [...log, today].slice(-CAP);
    await AsyncStorage.setItem(storageKey, JSON.stringify(log)).catch(() => {});
  }
  return log;
}

// Prime and record today before Home mounts. Otherwise the streak pill paints
// as 0 for one frame and changes to 1 after its mount effect reads storage.
export async function primeActiveDaySnapshot(): Promise<void> {
  activeDaySnapshot = await readAndMarkActiveDay(dayKey(new Date()));
}

// Milliseconds from `now` until the next local midnight. setHours(24,…) rolls
// forward one day (normalizing month/year), so this stays correct across month
// and year boundaries; a DST shift only moves the target by an hour, which the
// reschedule below self-corrects.
function msUntilNextLocalMidnight(now: Date): number {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next.getTime() - now.getTime();
}

// The current local day key, kept live. `dayKey(new Date())` captured in a memo
// or a mount effect goes stale the moment the app outlives a calendar day —
// which iOS makes routine, since it keeps apps suspended in the switcher for
// days. This hook re-derives the day on two signals:
//   • AppState → 'active' — a warm resume (the common case: the user reopens a
//     resident app the next morning without a cold launch), and
//   • a timer armed for the next local midnight — a day that rolls over while
//     the app stays foregrounded and alive.
// Consumers that depend on "today" (the active-day log, the daily verse, the
// streak count) re-run when the returned key changes.
export function useCurrentDayKey(): string {
  const [key, setKey] = useState(() => dayKey(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const sync = () => {
      const next = dayKey(new Date());
      setKey(prev => (prev === next ? prev : next));
    };

    const armMidnight = () => {
      if (timer) clearTimeout(timer);
      // +1s buffer so the timer fires just after the boundary, never a hair before.
      timer = setTimeout(() => {
        sync();
        armMidnight();
      }, msUntilNextLocalMidnight(new Date()) + 1000);
    };

    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      // A long suspend may have blown past the armed timer without it firing, so
      // re-sync and re-arm from the actual wake time.
      sync();
      armMidnight();
    });

    sync(); // in case the day already changed between initial render and effect
    armMidnight();

    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return key;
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

// Marks today as active and returns the recorded active-day keys. Re-runs
// whenever the live day key changes (warm resume or midnight rollover), so a
// reader who shows up every day on a resident app still logs day 2, 3, 4… — not
// only on the mount of a cold launch.
function useActiveDayLog(): string[] {
  const [logged, setLogged] = useState<string[]>(() => activeDaySnapshot ?? []);
  const today = useCurrentDayKey();

  useEffect(() => {
    let cancelled = false;
    const isCurrent = captureLocalDataOwner();
    (async () => {
      const log = await readAndMarkActiveDay(today);
      if (cancelled || !isCurrent()) return;
      activeDaySnapshot = log;
      setLogged(log);
    })();
    return () => {
      cancelled = true;
    };
  }, [today]);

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
