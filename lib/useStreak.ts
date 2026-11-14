import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { scopedStorageKey, captureLocalDataOwner } from '@/lib/localDataScope';
import { useJourney } from '@/lib/useJourney';
import { useRoadStops } from '@/lib/journey/roadStops';
import { computeStreak, dayKey, readingDayKeys, type Streak } from '@/lib/streak';
import { OPENED_DAYS_KEY } from '@/lib/openedDays';

const KEY = OPENED_DAYS_KEY;
const CAP = 400;
let activeDaySnapshot: string[] | null = null;

// Wipe the activity log (used when permanently deleting an account, so no
// engagement history lingers on the device).
export async function clearStreakData() {
  await AsyncStorage.removeItem(scopedStorageKey(KEY)).catch(() => {});
}

// Local-day key (YYYY-MM-DD), shared with lib/streak.ts.
export { dayKey };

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

export type StreakDetails = Streak & {
  /** Days the reader read (the ledger's filled marks). */
  readDays: Set<string>;
  /** Days the app was opened: the old log, kept for days before the switch. */
  openedDays: string[];
  today: string;
};

// Marks today as opened and returns the opened-day log. Re-runs whenever the
// live day key changes (warm resume or midnight rollover).
function useActiveDayLog(): { log: string[]; today: string } {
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

  return { log: logged, today };
}

// The reading streak (lib/streak.ts): days a journey day was sealed or a road
// quiz or detour finished, with one rest day a week.
export function useStreakDetails(): StreakDetails {
  const { log, today } = useActiveDayLog();
  const { active, history, paused } = useJourney();
  const { stops } = useRoadStops();

  return useMemo(() => {
    const readDays = readingDayKeys({ journeys: [active, ...(history ?? []), ...(paused ?? [])], stopsDone: stops?.done, openedDays: log });
    return { ...computeStreak(readDays, today), readDays, openedDays: log, today };
  }, [active, history, paused, stops?.done, log, today]);
}

// Current streak in days only — the home pill's number.
export function useStreak(): number {
  return useStreakDetails().current;
}
