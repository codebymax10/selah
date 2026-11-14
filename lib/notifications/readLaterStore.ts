import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Journey } from '@/lib/journey/types';
import { readingMinutes } from '@/lib/journey/readingTime';
import { scopedStorageKey } from '@/lib/localDataScope';
import type { NotificationContent } from '@/lib/notifications/dailyContent';

// The "read later" reminder's storage and content (see readLater.ts). Kept
// apart from the hook so the scheduler can read it without an import cycle.

const KEY = 'selah_read_later_v1';

export type ReadLater = {
  journeyId: string;
  dayIndex: number;
  /** When the reminder fires (ms). */
  at: number;
};

export type ReadLaterWhen = 'tonight' | 'tomorrow';

export const readLaterListeners = new Set<() => void>();

export async function readReadLater(): Promise<ReadLater | null> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(KEY));
    if (!raw) return null;
    const v = JSON.parse(raw) as ReadLater;
    return typeof v?.journeyId === 'string' && Number.isFinite(v.dayIndex) && Number.isFinite(v.at) ? v : null;
  } catch {
    return null;
  }
}

export async function writeReadLater(value: ReadLater) {
  await AsyncStorage.setItem(scopedStorageKey(KEY), JSON.stringify(value));
  readLaterListeners.forEach(l => l());
}

/** Before 7pm: 8pm tonight. Until 9:30pm: in 90 minutes. Later: 9am tomorrow. */
export function readLaterTarget(now: Date): { at: Date; when: ReadLaterWhen } {
  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour < 19) {
    const at = new Date(now);
    at.setHours(20, 0, 0, 0);
    return { at, when: 'tonight' };
  }
  if (hour < 21.5) return { at: new Date(now.getTime() + 90 * 60_000), when: 'tonight' };
  const at = new Date(now);
  at.setDate(at.getDate() + 1);
  at.setHours(9, 0, 0, 0);
  return { at, when: 'tomorrow' };
}

/** The reminder itself, or null once the day is read or the plan changed. */
export function readLaterContent(later: ReadLater | null, journey: Journey | null, now: Date): NotificationContent | null {
  if (!later || later.at <= now.getTime() || !journey || journey.id !== later.journeyId) return null;
  const day = journey.days[later.dayIndex];
  if (!day || day.completed) return null;
  const minutes = readingMinutes(day);
  return {
    kind: 'journey',
    title: later.dayIndex === 0 ? 'Your first reading is waiting' : `Day ${later.dayIndex + 1} is waiting`,
    body: minutes ? `${day.hook ?? day.theme} · about ${minutes} min` : day.hook ?? day.theme,
    route: `/journey/${later.dayIndex}`,
  };
}
