import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { captureLocalDataOwner, getActiveLocalDataScope, scopedStorageKey } from '@/lib/localDataScope';
import { trackLocalDataWrite } from '@/lib/localDataWrites';
import { notifyLocalData, subscribeLocalData } from '@/lib/localDataStore';
import {
  EMPTY_ROAD_STOPS,
  ROAD_STOPS_KEY,
  mergeRoadStops,
  normalizeRoadStops,
  roadStopsEqual,
  type RoadStops,
} from '@/lib/journey/roadStopsMerge';

// The road's special stops the reader has finished: a quiz played to its end,
// a detour marked done, keyed by stop ('mark:2:quiz', 'mark:4:detour'), and the
// detour passages ticked in the reader. Kept per account scope on the device and
// mirrored to the `road_stops` table for accounts (lib/userDataSync.ts), so a
// new phone or a reinstall keeps them. Merging is a union (roadStopsMerge.ts).

export { ROAD_STOPS_KEY, type RoadStops } from '@/lib/journey/roadStopsMerge';

const EMPTY = EMPTY_ROAD_STOPS;

let snapshot: RoadStops | undefined;
let snapshotScope = '';

export async function readRoadStops(): Promise<RoadStops> {
  const raw = await AsyncStorage.getItem(scopedStorageKey(ROAD_STOPS_KEY));
  if (!raw) return EMPTY;
  try {
    return normalizeRoadStops(JSON.parse(raw));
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
    const current = await readRoadStops();
    const next = change(current);
    if (!owner() || next === current) return;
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

/**
 * Fold the account's synced copy into this device's, in the same write queue
 * as the reader's own taps so neither can drop the other. Returns the merged
 * copy (what the server should end up holding too).
 */
export async function mergeSyncedRoadStops(remote: RoadStops): Promise<RoadStops> {
  let merged: RoadStops = EMPTY;
  await update(current => {
    merged = mergeRoadStops(current, remote);
    return roadStopsEqual(merged, current) ? current : merged;
  });
  return merged;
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
  // Edits go through useRoadStopActions, which also syncs them.
  return { stops: value };
}
