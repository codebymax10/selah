import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { STARTER_JOURNEYS, buildJourneyFromStarter } from '@/constants/StarterJourneys';
import { captureLocalDataOwner, getActiveLocalDataScope, scopedStorageKey } from '@/lib/localDataScope';
import { trackLocalDataWrite } from '@/lib/localDataWrites';
import { notifyLocalData, readJourneyData, readTranslationData, subscribeLocalData, writeJourneyData } from '@/lib/localDataStore';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';
import { persistJourneyChange } from '@/lib/journeySync';
import { currentDayIndex } from '@/lib/journey/types';
import { nextJourneyUpdatedAt } from '@/lib/journeySyncHelpers';
import { setPersonProperties, track } from '@/lib/analytics';

export const FIRST_READING_KEY = 'selah_first_reading_v1';
export type FirstReading = {
  version: 1;
  starterKey: string;
  choice: 'read' | 'explore';
  phase: 'pending' | 'ready' | 'reading' | 'finished';
  createdAt: number;
  journeyId?: string;
  reminderStartAt?: number;
};

let snapshot: FirstReading | null | undefined;
let snapshotScope = '';

export async function readFirstReading(): Promise<FirstReading | null> {
  const raw = await AsyncStorage.getItem(scopedStorageKey(FIRST_READING_KEY));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as FirstReading;
    return value.version === 1 && STARTER_JOURNEYS.some(s => s.key === value.starterKey) &&
      ['read', 'explore'].includes(value.choice) &&
      ['pending', 'ready', 'reading', 'finished'].includes(value.phase) &&
      Number.isFinite(value.createdAt) ? value : null;
  } catch { return null; }
}

export async function primeFirstReadingSnapshot() {
  snapshot = await readFirstReading();
  snapshotScope = getActiveLocalDataScope();
}

export async function writeFirstReading(value: FirstReading) {
  const owner = captureLocalDataOwner();
  const write = AsyncStorage.setItem(scopedStorageKey(FIRST_READING_KEY), JSON.stringify(value));
  trackLocalDataWrite(write);
  await write;
  if (!owner()) return;
  snapshot = value;
  snapshotScope = getActiveLocalDataScope();
  notifyLocalData('firstReading');
}

export function useFirstReading() {
  const initial = snapshotScope === getActiveLocalDataScope() ? snapshot : undefined;
  const [value, setValue] = useState<FirstReading | null>(initial ?? null);
  const [loading, setLoading] = useState(initial === undefined);
  useEffect(() => {
    let mounted = true;
    const owner = captureLocalDataOwner();
    let revision = 0;
    const refresh = async () => {
      const request = ++revision;
      const next = await readFirstReading();
      if (!mounted || !owner() || request !== revision) return;
      setValue(next);
      setLoading(false);
    };
    void refresh().catch(() => { if (mounted) setLoading(false); });
    const unsubscribe = subscribeLocalData('firstReading', () => { void refresh().catch(() => {}); });
    return () => { mounted = false; unsubscribe(); };
  }, []);
  return { firstReading: value, loading };
}

const running = new Map<string, Promise<string>>();

// Runs after auth hydration. The saved choice survives OAuth recreation; the
// deterministic ID makes a retry after a partial disk write safe. Never replace
// an existing account's active plan or start another plan for a returning reader.
export function openFirstReading(userId: string | null, signedIn: boolean, start = false): Promise<string> {
  const scope = getActiveLocalDataScope();
  const existing = running.get(scope);
  if (existing) return existing;
  const run = (async () => {
    const owner = captureLocalDataOwner();
    const selection = await readFirstReading();
    if (!selection || !owner()) return '/(tabs)';
    if (selection.choice === 'explore' && !start) {
      await writeFirstReading({ ...selection, phase: 'ready' });
      return '/(tabs)';
    }
    const [state, profile, translation] = await Promise.all([
      readJourneyData(), readOnboardingProfile(), readTranslationData(),
    ]);
    if (!owner()) return '/(tabs)';
    const id = `first-reading-${selection.createdAt}-${selection.starterKey}`;
    if (state.active) {
      const own = state.active.id === id || state.active.id === selection.journeyId;
      await writeFirstReading({ ...selection, phase: own ? 'reading' : 'finished', journeyId: own ? state.active.id : undefined });
      return start ? `/journey/${currentDayIndex(state.active)}` : '/(tabs)';
    }
    if (state.history.length || selection.phase === 'finished' || selection.phase === 'reading') {
      await writeFirstReading({ ...selection, phase: 'finished' });
      return '/(tabs)';
    }
    const journey = { ...buildJourneyFromStarter(selection.starterKey, translation, profile), id };
    const next = { ...state, active: journey, updatedAt: nextJourneyUpdatedAt(state.updatedAt) };
    if (signedIn && userId) await persistJourneyChange(userId, next);
    else await writeJourneyData(next, true);
    if (!owner()) return '/(tabs)';
    await writeFirstReading({ ...selection, choice: 'read', phase: 'reading', journeyId: id });
    track('journey_started', { starter_key: selection.starterKey, day_count: journey.days.length });
    track('onboarding_reading_started', { starter_key: selection.starterKey });
    setPersonProperties({ journey_key: selection.starterKey, journey_days_done: 0 });
    // Land on the road with Day 1 lit, not inside the reading: someone without
    // seven minutes right now can leave with a reminder instead of nothing.
    return start ? '/journey/0' : '/(tabs)';
  })().finally(() => running.delete(scope));
  running.set(scope, run);
  return run;
}
