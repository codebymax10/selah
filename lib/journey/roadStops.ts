import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { captureLocalDataOwner, getActiveLocalDataScope, scopedStorageKey } from '@/lib/localDataScope';
import { trackLocalDataWrite } from '@/lib/localDataWrites';
import { notifyLocalData, subscribeLocalData } from '@/lib/localDataStore';

// The road's special stops the reader has finished: a quiz played to its end,
// a detour marked done, keyed by stop ('mark:2:quiz', 'mark:4:detour'), and the
// detour passages ticked in the reader. Local to this device (per account
// scope), like the first-reading state: a detour or quiz never costs a reading
// day, so losing these on a reinstall only re-opens a game or a side reading.

export const ROAD_STOPS_KEY = 'selah_road_stops_v1';

export type RoadStops = {
  version: 1;
  /** Stop key → when it was finished (ms). */
  done: Record<string, number>;
  /** Detour stop key → passageReadKey() of each passage ticked in the reader. */
  read: Record<string, string[]>;
};

const EMPTY: RoadStops = { version: 1, done: {}, read: {} };

let snapshot: RoadStops | undefined;
let snapshotScope = '';

function normalize(value: unknown): RoadStops {
  if (!value || typeof value !== 'object') return EMPTY;
  const v = value as Partial<RoadStops>;
  if (v.version !== 1) return EMPTY;
  const done: Record<string, number> = {};
  for (const [k, t] of Object.entries(v.done ?? {})) if (typeof t === 'number' && Number.isFinite(t)) done[k] = t;
  const read: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(v.read ?? {})) {
    if (Array.isArray(list)) read[k] = list.filter((x): x is string => typeof x === 'string');
  }
  return { version: 1, done, read };
}

export async function readRoadStops(): Promise<RoadStops> {
  const raw = await AsyncStorage.getItem(scopedStorageKey(ROAD_STOPS_KEY));
  if (!raw) return EMPTY;
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return EMPTY;
  }
}

// Writes are read-modify-write on the latest disk copy, one at a time, so two
// quick updates (a passage tick, then Done) never drop each other.
let queue: Promise<unknown> = Promise.resolve();
function update(change: (current: RoadStops) => RoadStops): Promise<void> {
  const owner = captureLocalDataOwner();
  const run = queue.then(async () => {
    const next = change(await readRoadStops());
    if (!owner()) return;
    const write = AsyncStorage.setItem(scopedStorageKey(ROAD_STOPS_KEY), JSON.stringify(next));
    trackLocalDataWrite(write);
    await write;
    if (!owner()) return;
    snapshot = next;
    snapshotScope = getActiveLocalDataScope();
    notifyLocalData('roadStops');
  });
  queue = run.catch(() => {});
  return run;
}

export function markRoadStopDone(key: string): Promise<void> {
  return update(s => (s.done[key] ? s : { ...s, done: { ...s.done, [key]: Date.now() } }));
}

export function markRoadStopPassageRead(key: string, passageKey: string): Promise<void> {
  return update(s => {
    const list = s.read[key] ?? [];
    if (list.includes(passageKey)) return s;
    return { ...s, read: { ...s.read, [key]: [...list, passageKey] } };
  });
}

export function useRoadStops() {
  const initial = snapshotScope === getActiveLocalDataScope() ? snapshot : undefined;
  const [value, setValue] = useState<RoadStops>(initial ?? EMPTY);
  useEffect(() => {
    let mounted = true;
    const owner = captureLocalDataOwner();
    let revision = 0;
    const refresh = async () => {
      const request = ++revision;
      const next = await readRoadStops();
      if (!mounted || !owner() || request !== revision) return;
      snapshot = next;
      snapshotScope = getActiveLocalDataScope();
      setValue(next);
    };
    void refresh().catch(() => {});
    const unsubscribe = subscribeLocalData('roadStops', () => { void refresh().catch(() => {}); });
    return () => { mounted = false; unsubscribe(); };
  }, []);
  const markDone = useCallback((key: string) => markRoadStopDone(key), []);
  const markPassageRead = useCallback((key: string, passageKey: string) => markRoadStopPassageRead(key, passageKey), []);
  return { stops: value, markDone, markPassageRead };
}
