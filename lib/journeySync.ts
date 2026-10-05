import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import {
  JOURNEY_STORAGE_KEY,
  normalizeJourneyState,
  notifyLocalData,
  readJourneyData,
} from '@/lib/localDataStore';
import {
  isActiveLocalDataUser,
  scopedUserStorageKey,
} from '@/lib/localDataScope';
import {
  isEmptyJourneyState,
  journeyStatesEqual,
  mergeJourneyStates,
  nextJourneyUpdatedAt,
} from '@/lib/journeySyncHelpers';
import { retryDelayMs } from '@/lib/userDataSyncHelpers';
import type { JourneyState } from '@/lib/journey/types';

export const JOURNEY_SYNC_STORAGE_KEY = 'selah_journey_sync_v1';

type JourneySyncIntent = {
  kind: 'upsert' | 'clear';
  revision: number;
};

const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const retryAttempts = new Map<string, number>();
// Back-to-back passes that ended unsettled. A pass that never converges must
// not re-run instantly forever (one device made ~73k requests a day that way);
// after a few tries it waits on the backoff schedule like a failed pass.
const unsettledPasses = new Map<string, number>();
const MAX_IMMEDIATE_PASSES = 3;
const runningSyncs = new Map<string, Promise<void>>();
const runningReconciliations = new Map<string, Promise<JourneyState>>();
const storageQueues = new Map<string, Promise<void>>();

function localStateKey(userId: string) {
  return scopedUserStorageKey(JOURNEY_STORAGE_KEY, userId);
}

function syncIntentKey(userId: string) {
  return scopedUserStorageKey(JOURNEY_SYNC_STORAGE_KEY, userId);
}

function enqueueStorage<T>(userId: string, operation: () => Promise<T>): Promise<T> {
  const previous = storageQueues.get(userId) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  storageQueues.set(userId, next.then(() => undefined, () => undefined));
  return next;
}

function asSyncIntent(value: unknown): JourneySyncIntent | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<JourneySyncIntent>;
  if (
    (candidate.kind !== 'upsert' && candidate.kind !== 'clear') ||
    typeof candidate.revision !== 'number' ||
    !Number.isFinite(candidate.revision)
  ) {
    return null;
  }
  return { kind: candidate.kind, revision: candidate.revision };
}

async function readSyncIntent(userId: string): Promise<JourneySyncIntent | null> {
  await (storageQueues.get(userId) ?? Promise.resolve());
  const raw = await AsyncStorage.getItem(syncIntentKey(userId));
  if (!raw) return null;
  try {
    return asSyncIntent(JSON.parse(raw));
  } catch {
    return null;
  }
}

// Local state as the write queue sees it: a user edit enqueued a moment ago
// (a passage ticked right before a screen mounted and reconciled) must be
// visible to the pass that decides what to merge, or the pass reads the copy
// from BEFORE the edit, merges that with the remote, and writes the result
// back over the edit.
async function readLocalQueued(): Promise<JourneyState> {
  return readJourneyData();
}

// Only merge a fresh local read with an ORIGINAL remote state. A candidate's
// synthetic revision must never compete with a user edit that arrived later.
async function guardAgainstNewerLocal(remote: JourneyState): Promise<JourneyState> {
  return mergeJourneyStates(await readJourneyData(), remote);
}

async function writeWithIntent(
  userId: string,
  prepare: (current: JourneyState) => JourneyState,
  kind?: JourneySyncIntent['kind'],
) {
  const written = await enqueueStorage(userId, async () => {
    const next = prepare(await readJourneyData());
    const intent: JourneySyncIntent = {
      kind: kind ?? (isEmptyJourneyState(next) ? 'clear' : 'upsert'),
      revision: next.updatedAt,
    };
    await AsyncStorage.multiSet([
      [localStateKey(userId), JSON.stringify(next)],
      [syncIntentKey(userId), JSON.stringify(intent)],
    ]);
    return { state: next, intent };
  });
  notifyLocalData('journey');
  return written;
}

function writeLocalWithIntent(userId: string, state: JourneyState, kind: JourneySyncIntent['kind']) {
  return writeWithIntent(userId, current => ({
    ...state,
    // A user edit queued behind a sync write must follow that write's revision,
    // even if the UI prepared the edit before the sync write reached storage.
    updatedAt: state.updatedAt > current.updatedAt
      ? state.updatedAt : nextJourneyUpdatedAt(current.updatedAt),
  }), kind);
}

function writeMergedLocalWithIntent(userId: string, remote: JourneyState | null) {
  return writeWithIntent(userId, current => remote ? mergeJourneyStates(current, remote) : current);
}

async function writeSyncedLocal(userId: string, state: JourneyState) {
  await enqueueStorage(userId, async () => {
    const next = await guardAgainstNewerLocal(state);
    await AsyncStorage.setItem(localStateKey(userId), JSON.stringify(next));
  });
  notifyLocalData('journey');
}

async function clearMatchingIntent(userId: string, completed: JourneySyncIntent) {
  await enqueueStorage(userId, async () => {
    const raw = await AsyncStorage.getItem(syncIntentKey(userId));
    if (!raw) return;
    let current: JourneySyncIntent | null = null;
    try {
      current = asSyncIntent(JSON.parse(raw));
    } catch {
      // A malformed marker must not be removed as if its work completed.
      return;
    }
    if (current?.kind === completed.kind && current.revision === completed.revision) {
      await AsyncStorage.removeItem(syncIntentKey(userId));
    }
  });
}

async function pullRemoteJourney(userId: string): Promise<JourneyState | null> {
  const { data, error } = await supabase
    .from('journeys')
    .select('state')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Journey pull failed: ${error.message}`);
  if (!data) return null;
  return normalizeJourneyState((data as { state: unknown }).state);
}

// The RPC locks the user's row and only accepts a state whose embedded revision
// is at least as new as the current one. If another device wins between our pull
// and push, it returns that copy so the client can merge and retry instead of
// blindly overwriting it.
async function commitRemoteJourney(state: JourneyState): Promise<JourneyState> {
  const { data, error } = await supabase.rpc('sync_journey_state', { p_state: state });
  if (error) throw new Error(`Journey push failed: ${error.message}`);
  return normalizeJourneyState(data);
}

function scheduleJourneySync(userId: string, delayMs = 600) {
  if (!isActiveLocalDataUser(userId)) return;
  const existing = pendingTimers.get(userId);
  if (existing) clearTimeout(existing);
  pendingTimers.set(userId, setTimeout(() => {
    pendingTimers.delete(userId);
    void syncJourney(userId);
  }, delayMs));
}

function scheduleRetry(userId: string) {
  if (!isActiveLocalDataUser(userId) || retryTimers.has(userId)) return;
  const attempt = retryAttempts.get(userId) ?? 0;
  retryAttempts.set(userId, attempt + 1);
  retryTimers.set(userId, setTimeout(() => {
    retryTimers.delete(userId);
    void syncJourney(userId);
  }, retryDelayMs(attempt)));
}

export async function persistJourneyChange(userId: string, state: JourneyState) {
  if (!isActiveLocalDataUser(userId)) return;
  await writeLocalWithIntent(userId, state, 'upsert');
  scheduleJourneySync(userId);
}

export async function clearJourneyForSync(userId: string, state: JourneyState) {
  if (!isActiveLocalDataUser(userId)) return;
  await writeLocalWithIntent(userId, state, 'clear');
  scheduleJourneySync(userId, 0);
}

async function syncJourneyInner(userId: string): Promise<boolean> {
  if (!await readSyncIntent(userId)) return true;

  const remote = await pullRemoteJourney(userId);
  const currentIntent = await readSyncIntent(userId);
  const local = await enqueueStorage(userId, readLocalQueued);
  if (!currentIntent) return true;

  // A newer local mutation arrived during the pull. Work from that newest copy;
  // clearing only compares exact intent revisions, so the older pass can never
  // acknowledge the newer edit by accident.
  let candidate = remote ? mergeJourneyStates(local, remote) : local;

  // A newer remote clear (or newer incompatible active-journey decision) can be
  // the complete merge result. Adopt it and retire only the intent we actually
  // reconciled; no redundant write is needed.
  if (remote && journeyStatesEqual(candidate, remote) && !journeyStatesEqual(candidate, local)) {
    await writeSyncedLocal(userId, remote);
    await clearMatchingIntent(userId, currentIntent);
    return (await readSyncIntent(userId)) === null;
  }

  let committedIntent = currentIntent;
  if (!journeyStatesEqual(candidate, local) || candidate.updatedAt !== currentIntent.revision) {
    const written = await writeMergedLocalWithIntent(userId, remote);
    // The queued guard may have incorporated another user edit. Upload the
    // exact state belonging to the marker we will acknowledge on success.
    candidate = written.state;
    committedIntent = written.intent;
  }

  const stored = await commitRemoteJourney(candidate);
  if (journeyStatesEqual(stored, candidate)) {
    await clearMatchingIntent(userId, committedIntent);
    return (await readSyncIntent(userId)) === null;
  }

  const resolved = mergeJourneyStates(candidate, stored);
  if (journeyStatesEqual(resolved, stored)) {
    await writeSyncedLocal(userId, stored);
    await clearMatchingIntent(userId, committedIntent);
    return (await readSyncIntent(userId)) === null;
  }

  await writeMergedLocalWithIntent(userId, stored);
  return false;
}

function syncJourney(userId: string): Promise<void> {
  if (!isActiveLocalDataUser(userId)) return Promise.resolve();
  const running = runningSyncs.get(userId);
  if (running) return running;

  const next = syncJourneyInner(userId)
    .then(clean => {
      if (!clean) {
        const passes = (unsettledPasses.get(userId) ?? 0) + 1;
        unsettledPasses.set(userId, passes);
        if (passes < MAX_IMMEDIATE_PASSES) scheduleJourneySync(userId, 0);
        else scheduleRetry(userId);
        return;
      }
      unsettledPasses.delete(userId);
      retryAttempts.delete(userId);
      const retry = retryTimers.get(userId);
      if (retry) clearTimeout(retry);
      retryTimers.delete(userId);
    })
    .catch(error => {
      console.warn('[sync] journey sync failed', error);
      scheduleRetry(userId);
    })
    .finally(() => {
      runningSyncs.delete(userId);
    });
  runningSyncs.set(userId, next);
  return next;
}

async function reconcileJourneyInner(userId: string): Promise<JourneyState> {
  let local = await enqueueStorage(userId, readLocalQueued);
  const existingIntent = await readSyncIntent(userId);
  if (existingIntent) {
    await syncJourney(userId);
    return readJourneyData();
  }

  let remote: JourneyState | null;
  try {
    remote = await pullRemoteJourney(userId);
  } catch (error) {
    // A legacy build may have created local work without a marker. Conservatively
    // make it durable now; the retry will pull and merge before it uploads.
    if (local.updatedAt > 0 || !isEmptyJourneyState(local)) {
      await writeMergedLocalWithIntent(userId, null);
      scheduleRetry(userId);
    }
    console.warn('[sync] journey reconciliation failed', error);
    return local;
  }

  // A user edit may have landed while the remote pull was in flight.
  const intentAfterPull = await readSyncIntent(userId);
  local = await enqueueStorage(userId, readLocalQueued);
  if (intentAfterPull) {
    await syncJourney(userId);
    return readJourneyData();
  }

  if (!remote) {
    if (local.updatedAt > 0 || !isEmptyJourneyState(local)) {
      await writeMergedLocalWithIntent(userId, null);
      scheduleJourneySync(userId, 0);
    }
    return local;
  }

  const resolved = mergeJourneyStates(local, remote);
  if (journeyStatesEqual(resolved, remote)) {
    if (!journeyStatesEqual(local, remote)) await writeSyncedLocal(userId, remote);
    return remote;
  }

  await writeMergedLocalWithIntent(userId, remote);
  scheduleJourneySync(userId, 0);
  return readJourneyData();
}

export function reconcileJourney(userId: string): Promise<JourneyState> {
  if (!isActiveLocalDataUser(userId)) return readJourneyData();
  const running = runningReconciliations.get(userId);
  if (running) return running;
  const next = reconcileJourneyInner(userId).finally(() => {
    runningReconciliations.delete(userId);
  });
  runningReconciliations.set(userId, next);
  return next;
}

/** Stop account-scoped timers and settle in-flight work before the scope swaps. */
export async function prepareJourneySyncForScope() {
  for (const timer of pendingTimers.values()) clearTimeout(timer);
  for (const timer of retryTimers.values()) clearTimeout(timer);
  pendingTimers.clear();
  retryTimers.clear();
  retryAttempts.clear();
  unsettledPasses.clear();

  await Promise.allSettled([
    ...runningSyncs.values(),
    ...runningReconciliations.values(),
    ...storageQueues.values(),
  ]);

  for (const timer of pendingTimers.values()) clearTimeout(timer);
  for (const timer of retryTimers.values()) clearTimeout(timer);
  pendingTimers.clear();
  retryTimers.clear();
  retryAttempts.clear();
  unsettledPasses.clear();
  storageQueues.clear();
}
