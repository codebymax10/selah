import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { isTranslation } from '@/constants/BibleBooks';
import {
  readAskHistoryData,
  readLastReadData,
  readLibraryData,
  readNotificationPreferenceData,
  readReaderSettingsData,
  readTranslationData,
  writeAskHistoryData,
  writeLastReadData,
  writeLibraryData,
  writeNotificationPreferenceData,
  writeReaderSettingsData,
  writeTranslationData,
  type LibraryData,
} from '@/lib/localDataStore';
import {
  readOnboardingProfile,
  saveOnboardingProfile,
  type OnboardingProfile,
} from '@/lib/useOnboardingProfile';
import type { AskFollowUp, AskHistoryItem } from '@/lib/useAskHistory';
import type {
  SavedHighlight,
  SavedInsight,
  SavedNote,
  SavedReflection,
} from '@/lib/useLibrary';
import {
  applyPendingDeletes,
  clearMatchingDirtyVersions,
  hasDirtyVersions,
  requireSupabaseData,
  resolveScalarSyncAction,
  retryDelayMs,
  toSyncErrorInfo,
  type DirtyArea,
  type DirtyVersions,
  type PendingRemoteDelete,
  type SyncErrorInfo,
  type SupabaseResult,
} from '@/lib/userDataSyncHelpers';
import {
  clearLocalDataScope,
  getActiveLocalDataUserId,
  isActiveLocalDataUser,
  scopedUserStorageKey,
  setOnboardingCompleted,
} from '@/lib/localDataScope';
import { prepareJourneySyncForScope } from '@/lib/journeySync';
import { mergeSyncedRoadStops } from '@/lib/journey/roadStops';
import { roadStopsFromRows, roadStopsToPush, type RoadStopRow } from '@/lib/journey/roadStopsMerge';

type RemoteProfile = {
  id: string;
  display_name: string | null;
  provider: string | null;
  onboarding_reason: OnboardingProfile['reason'] | null;
  onboarding_experience: OnboardingProfile['experience'] | null;
  onboarding_needs: OnboardingProfile['needs'] | null;
  custom_reason: string | null;
  custom_need: string | null;
  completed_at: string | null;
  updated_at: string | null;
};

type RemotePreferences = {
  user_id: string;
  bible_translation: string | null;
  notification_preference: string | null;
  reader_theme: string | null;
  reader_font: string | null;
  reader_font_size: number | null;
  reader_line_spacing: number | null;
  reader_layout: string | null;
  updated_at: string | null;
};

type RemoteProgress = {
  user_id: string;
  book_id: string;
  chapter: number;
  updated_at: string | null;
};

type RemoteHighlight = {
  client_id: string;
  book_id: string;
  book_name: string;
  chapter: number;
  verse: number;
  verse_end: number | null;
  verse_text: string;
  color: string;
  translation: string;
  saved_at: string | null;
};

type RemoteNote = {
  client_id: string;
  book_id: string;
  book_name: string;
  chapter: number;
  verse: number;
  verse_end: number | null;
  verse_numbers: number[] | null;
  verse_text: string;
  note_text: string;
  translation: string;
  saved_at: string | null;
};

type RemoteReflection = {
  client_id: string;
  book_id: string;
  book_name: string;
  chapter: number;
  chapter_text: string;
  questions: string[] | null;
  answers: string[] | null;
  translation: string;
  saved_at: string | null;
};

type RemoteInsight = {
  client_id: string;
  question: string;
  answer: string;
  passages: unknown;
  translation: string;
  source: string | null;
  chat: unknown;
  saved_at: string | null;
};

type RemoteAskHistory = {
  id: string;
  client_id: string;
  question: string;
  answer: string;
  passages: unknown;
  translation: string;
  created_at: string | null;
};

type RemoteAskFollowUp = {
  client_id: string;
  history_id: string;
  question: string;
  answer: string;
  passages: unknown;
  created_at: string | null;
};

type RemoteTombstone = {
  payload: unknown;
};

// Tombstone payloads are written by this same client, but a malformed or
// future-version row should be ignored rather than crash a sync. A row only has
// to carry a string id + kind to be applied; applyPendingDeletes ignores kinds
// it doesn't recognize.
function asPendingRemoteDelete(value: unknown): PendingRemoteDelete | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.kind !== 'string') return null;
  return record as PendingRemoteDelete;
}

const LEGACY_LAST_SYNCED_USER_KEY = 'selah_last_synced_user_id';
const LAST_SYNCED_AT_KEY = 'selah_last_synced_at';
// The streak's "opened the app today" log. A grow-only set of YYYY-MM-DD day
// keys, unioned across devices so the streak survives a reinstall / new phone.
const ACTIVE_DAYS_KEY = 'selah_active_days_v1';
const ACTIVE_DAYS_CAP = 400;
const DIRTY_AREAS_KEY_PREFIX = 'selah_sync_dirty_v1:';
const PENDING_DELETES_KEY_PREFIX = 'selah_sync_deletes_v1:';
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const retryAttempts = new Map<string, number>();
const runningSyncs = new Map<string, Promise<void>>();
const runningAreaSyncs = new Set<Promise<void>>();
const pendingHydrationUsers = new Set<string>();
const storageMutationQueues = new Map<string, Promise<void>>();
let dirtyRevision = Date.now();

// ── Observable sync status (for the Account screen) ─────────────────────────
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
export type SyncState = {
  status: SyncStatus;
  lastSyncedAt: number | null;
  lastError: SyncErrorInfo | null;
};

let syncState: SyncState = { status: 'idle', lastSyncedAt: null, lastError: null };
const syncListeners = new Set<(s: SyncState) => void>();

export function getSyncState(): SyncState {
  return syncState;
}

export function subscribeSyncState(listener: (s: SyncState) => void): () => void {
  syncListeners.add(listener);
  return () => { syncListeners.delete(listener); };
}

function setSyncState(patch: Partial<SyncState>) {
  syncState = { ...syncState, ...patch };
  syncListeners.forEach(listener => listener(syncState));
}

function lastSyncedAtKey(userId: string) {
  return scopedUserStorageKey(LAST_SYNCED_AT_KEY, userId);
}

function activeDaysKey(userId: string) {
  return scopedUserStorageKey(ACTIVE_DAYS_KEY, userId);
}

async function readLocalActiveDays(userId: string): Promise<string[]> {
  const raw = await AsyncStorage.getItem(activeDaysKey(userId)).catch(() => null);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((d): d is string => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Stops work tied to the previous storage namespace and hydrates only the next
 * account's observable sync status. The app shell awaits this before changing
 * the active local-data scope.
 */
export async function prepareUserDataSyncForScope(userId: string | null) {
  // Pending hydrations belong to the outgoing scope; the gate schedules the
  // incoming account's hydration itself after the namespace flips. The
  // account-switch path reaches here without the sign-out cleanup, so this
  // clear cannot live only in clearLocalUserDataForSignOut.
  pendingHydrationUsers.clear();
  await prepareJourneySyncForScope();
  for (const timer of pendingTimers.values()) clearTimeout(timer);
  for (const timer of retryTimers.values()) clearTimeout(timer);
  pendingTimers.clear();
  retryTimers.clear();
  retryAttempts.clear();

  await Promise.allSettled([...runningSyncs.values(), ...runningAreaSyncs]);

  // A completing request can schedule a retry in its failure/finally path.
  for (const timer of pendingTimers.values()) clearTimeout(timer);
  for (const timer of retryTimers.values()) clearTimeout(timer);
  pendingTimers.clear();
  retryTimers.clear();
  retryAttempts.clear();

  const raw = userId
    ? await AsyncStorage.getItem(lastSyncedAtKey(userId)).catch(() => null)
    : null;
  const lastSyncedAt = raw ? Number(raw) : NaN;
  setSyncState({
    status: 'idle',
    lastSyncedAt: Number.isFinite(lastSyncedAt) ? lastSyncedAt : null,
    lastError: null,
  });
}

function dirtyAreasKey(userId: string) {
  return `${DIRTY_AREAS_KEY_PREFIX}${userId}`;
}

function pendingDeletesKey(userId: string) {
  return `${PENDING_DELETES_KEY_PREFIX}${userId}`;
}

function readStoredJson<T>(key: string, fallback: T): Promise<T> {
  const previous = storageMutationQueues.get(key) ?? Promise.resolve();
  let result = fallback;
  const next = previous
    .catch(() => {})
    .then(async () => {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return;
      try {
        result = JSON.parse(raw) as T;
      } catch {
        // Corrupt metadata self-heals to the fallback, like every other local
        // read. Throwing here wedged sync permanently: every retry re-read the
        // same bad value and failed before reaching the network.
        console.warn(`[sync] resetting corrupt sync metadata: ${key}`);
        await AsyncStorage.removeItem(key).catch(() => {});
      }
    });
  storageMutationQueues.set(key, next);
  return next
    .finally(() => {
      if (storageMutationQueues.get(key) === next) storageMutationQueues.delete(key);
    })
    .then(() => result);
}

function mutateStoredJson<T>(
  key: string,
  fallback: T,
  mutate: (current: T) => T,
): Promise<T> {
  const previous = storageMutationQueues.get(key) ?? Promise.resolve();
  let result = fallback;
  const next = previous
    .catch(() => {})
    .then(async () => {
      const raw = await AsyncStorage.getItem(key);
      let current = fallback;
      if (raw) {
        try {
          current = JSON.parse(raw) as T;
        } catch {
          // Self-heal: mutate from the fallback and let the write below replace
          // the corrupt value with valid JSON (see readStoredJson).
          console.warn(`[sync] resetting corrupt sync metadata: ${key}`);
        }
      }
      result = mutate(current);
      if (Array.isArray(result) ? result.length === 0 : Object.keys(result as object).length === 0) {
        await AsyncStorage.removeItem(key);
      } else {
        await AsyncStorage.setItem(key, JSON.stringify(result));
      }
    });
  storageMutationQueues.set(key, next);
  return next
    .finally(() => {
      if (storageMutationQueues.get(key) === next) storageMutationQueues.delete(key);
    })
    .then(() => result);
}

function nextDirtyRevision(): number {
  dirtyRevision = Math.max(Date.now(), dirtyRevision + 1);
  return dirtyRevision;
}

function readDirtyVersions(userId: string): Promise<DirtyVersions> {
  return readStoredJson(dirtyAreasKey(userId), {});
}

function markDirtyAreas(userId: string, areas: DirtyArea[]): Promise<DirtyVersions> {
  return mutateStoredJson<DirtyVersions>(dirtyAreasKey(userId), {}, current => {
    const next = { ...current };
    for (const area of areas) next[area] = nextDirtyRevision();
    return next;
  });
}

function clearCompletedDirtyAreas(
  userId: string,
  completedSnapshot: DirtyVersions,
): Promise<DirtyVersions> {
  return mutateStoredJson<DirtyVersions>(
    dirtyAreasKey(userId),
    {},
    current => clearMatchingDirtyVersions(current, completedSnapshot),
  );
}

function readPendingDeletes(userId: string): Promise<PendingRemoteDelete[]> {
  return readStoredJson(pendingDeletesKey(userId), []);
}

function enqueuePendingDelete(
  userId: string,
  deletion: PendingRemoteDelete,
): Promise<PendingRemoteDelete[]> {
  return mutateStoredJson<PendingRemoteDelete[]>(pendingDeletesKey(userId), [], current => {
    const existingIndex = current.findIndex(item => item.id === deletion.id);
    if (existingIndex < 0) return [...current, deletion];
    return current.map((item, index) => index === existingIndex ? deletion : item);
  });
}

function clearCompletedDeletes(
  userId: string,
  completedIds: Set<string>,
): Promise<PendingRemoteDelete[]> {
  return mutateStoredJson<PendingRemoteDelete[]>(
    pendingDeletesKey(userId),
    [],
    current => current.filter(item => !completedIds.has(item.id)),
  );
}

async function hasPendingSyncWork(userId: string): Promise<boolean> {
  const [dirty, deletions] = await Promise.all([
    readDirtyVersions(userId),
    readPendingDeletes(userId),
  ]);
  return hasDirtyVersions(dirty) || deletions.length > 0;
}

async function checkedQuery<T>(
  operation: string,
  query: PromiseLike<SupabaseResult<T>>,
): Promise<T> {
  return requireSupabaseData(operation, await query);
}

// Run independent push/delete steps to completion and surface EVERY failure,
// not just the first. Promise.all's fail-fast rejection made one broken table
// (July's missing saved_insights.chat column) hide its siblings' outcomes and
// left their requests racing the scheduled retry; with allSettled the healthy
// tables finish syncing and the thrown error names all the real failures.
async function allSettledOrThrow(tasks: Promise<unknown>[]): Promise<void> {
  const results = await Promise.allSettled(tasks);
  const failures = results
    .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    .map(r => r.reason);
  if (!failures.length) return;
  if (failures.length === 1) throw failures[0];
  throw new Error(
    failures.map(reason => (reason instanceof Error ? reason.message : String(reason))).join(' | '),
  );
}

function recordSyncFailure(userId: string, error: unknown) {
  const info = toSyncErrorInfo(error);
  console.warn('[sync] user data sync failed', info);
  if (!isActiveLocalDataUser(userId)) return;
  setSyncState({ status: 'error', lastError: info });
  scheduleRetry(userId);
}
function toIso(ms: number | undefined): string {
  return new Date(ms && Number.isFinite(ms) ? ms : Date.now()).toISOString();
}

function toMs(value: string | null | undefined): number {
  const ms = value ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : Date.now();
}

function asPassages(value: unknown) {
  return Array.isArray(value) ? value as SavedInsight['passages'] : [];
}

function asChatMessages(value: unknown) {
  return Array.isArray(value) && value.length > 0 ? value as SavedInsight['chat'] : undefined;
}

function byNewest<T>(items: T[], keyFor: (item: T) => string, timeFor: (item: T) => number): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    const key = keyFor(item);
    const current = map.get(key);
    if (!current || timeFor(item) >= timeFor(current)) map.set(key, item);
  }
  return [...map.values()];
}

function mergeLibrary(local: LibraryData, remote: LibraryData): LibraryData {
  return {
    // A highlight is keyed by its START verse (verseEnd is deliberately NOT in
    // the key — it's an attribute, not identity). Two highlights can't share a
    // start verse: per-verse color would be ambiguous, so re-saving the same
    // start must OVERWRITE, and same-start edits across devices resolve
    // newest-wins here. Adding verseEnd would let 5–7 and 5–9 survive as
    // separate rows and re-introduce overlapping-ghost highlights. Overlap
    // replacement across DIFFERENT start verses is handled at save time
    // (saveHighlight tombstones the items it supersedes), not here.
    highlights: byNewest(
      [...local.highlights, ...remote.highlights],
      item => `${item.bookId}:${item.chapter}:${item.verse}:${item.translation}`,
      item => item.savedAt,
    ),
    notes: byNewest(
      [...local.notes, ...remote.notes],
      item => `${item.bookId}:${item.chapter}:${item.verse}:${item.translation}`,
      item => item.savedAt,
    ),
    reflections: byNewest(
      [...local.reflections, ...remote.reflections],
      item => item.id,
      item => item.savedAt,
    ),
    insights: byNewest(
      [...local.insights, ...remote.insights],
      item => item.id,
      item => item.savedAt,
    ),
  };
}

function mergeAskHistory(local: AskHistoryItem[], remote: AskHistoryItem[]): AskHistoryItem[] {
  // Merge copies of the same ask item by id, UNIONING their follow-ups. A plain
  // newest-wins dedup would keep only one copy and silently drop the other
  // copy's follow-ups — so a follow-up added on device A and one added on device
  // B (to the same question) couldn't both survive a sync.
  const byId = new Map<string, AskHistoryItem>();
  for (const raw of [...local, ...remote]) {
    // Normalize on ingestion: a legacy/malformed record without a followUps
    // array would otherwise throw in the union below (or in the final sort)
    // and permanently wedge sync for the whole account.
    const item = Array.isArray(raw.followUps) ? raw : { ...raw, followUps: [] };
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      continue;
    }
    const newer = item.createdAt >= existing.createdAt ? item : existing;
    byId.set(item.id, {
      ...newer,
      followUps: byNewest(
        [...existing.followUps, ...item.followUps],
        followUp => followUp.id,
        followUp => followUp.createdAt,
      ),
    });
  }

  return [...byId.values()]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20)
    .map(item => ({
      ...item,
      followUps: [...item.followUps].sort((a, b) => a.createdAt - b.createdAt),
    }));
}

function remoteProfileToLocal(row: RemoteProfile | null): OnboardingProfile | null {
  if (
    !row?.onboarding_reason ||
    !row.onboarding_experience ||
    !Array.isArray(row.onboarding_needs) ||
    row.onboarding_needs.length === 0 ||
    !row.completed_at
  ) {
    return null;
  }

  return {
    version: 2,
    completed: true,
    name: row.display_name?.trim() || 'Friend',
    reason: row.onboarding_reason,
    experience: row.onboarding_experience,
    needs: row.onboarding_needs,
    customReason: row.custom_reason ?? undefined,
    customNeed: row.custom_need ?? undefined,
    completedAt: toMs(row.completed_at),
  };
}

function profilesHaveSameContent(
  left: OnboardingProfile | null,
  right: OnboardingProfile | null,
): boolean {
  if (!left || !right) return left === right;
  return (
    left.name === right.name &&
    left.reason === right.reason &&
    left.experience === right.experience &&
    left.customReason === right.customReason &&
    left.customNeed === right.customNeed &&
    left.needs.length === right.needs.length &&
    left.needs.every((need, index) => need === right.needs[index])
  );
}

async function fetchRemoteData(userId: string) {
  const [
    profile,
    preferences,
    progress,
    highlights,
    notes,
    reflections,
    insights,
    askHistory,
    askFollowups,
    activeDays,
    tombstones,
  ] = await Promise.all([
    checkedQuery(
      'fetch profile',
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    ),
    checkedQuery(
      'fetch preferences',
      supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    ),
    checkedQuery(
      'fetch reading progress',
      supabase.from('reading_progress').select('*').eq('user_id', userId).maybeSingle(),
    ),
    checkedQuery('fetch highlights', supabase.from('highlights').select('*').eq('user_id', userId)),
    checkedQuery('fetch notes', supabase.from('notes').select('*').eq('user_id', userId)),
    checkedQuery(
      'fetch reflections',
      supabase.from('reflections').select('*').eq('user_id', userId),
    ),
    checkedQuery(
      'fetch saved insights',
      supabase.from('saved_insights').select('*').eq('user_id', userId),
    ),
    checkedQuery(
      'fetch ask history',
      supabase.from('ask_history').select('*').eq('user_id', userId),
    ),
    checkedQuery(
      'fetch ask follow-ups',
      supabase.from('ask_followups').select('*').eq('user_id', userId),
    ),
    checkedQuery(
      'fetch active days',
      supabase.from('active_days').select('day').eq('user_id', userId),
    ),
    checkedQuery(
      'fetch sync tombstones',
      supabase.from('sync_tombstones').select('payload').eq('user_id', userId),
    ),
  ]);

  const remoteLibrary: LibraryData = {
    highlights: ((highlights ?? []) as RemoteHighlight[]).map(row => ({
      id: row.client_id,
      bookId: row.book_id,
      bookName: row.book_name,
      chapter: row.chapter,
      verse: row.verse,
      verseEnd: row.verse_end ?? undefined,
      verseText: row.verse_text,
      color: row.color,
      translation: row.translation,
      savedAt: toMs(row.saved_at),
    })),
    notes: ((notes ?? []) as RemoteNote[]).map(row => ({
      id: row.client_id,
      bookId: row.book_id,
      bookName: row.book_name,
      chapter: row.chapter,
      verse: row.verse,
      verseEnd: row.verse_end ?? undefined,
      verseNumbers: row.verse_numbers ?? undefined,
      verseText: row.verse_text,
      noteText: row.note_text,
      translation: row.translation,
      savedAt: toMs(row.saved_at),
    })),
    reflections: ((reflections ?? []) as RemoteReflection[]).map(row => ({
      id: row.client_id,
      bookId: row.book_id,
      bookName: row.book_name,
      chapter: row.chapter,
      chapterText: row.chapter_text,
      questions: row.questions ?? [],
      answers: row.answers ?? [],
      translation: row.translation,
      savedAt: toMs(row.saved_at),
    })),
    insights: ((insights ?? []) as RemoteInsight[]).map(row => ({
      id: row.client_id,
      question: row.question,
      answer: row.answer,
      passages: asPassages(row.passages),
      translation: row.translation,
      source: row.source === 'explain' ? 'explain' as const : undefined,
      chat: asChatMessages(row.chat),
      savedAt: toMs(row.saved_at),
    })),
  };

  const histories = (askHistory ?? []) as RemoteAskHistory[];
  const followups = (askFollowups ?? []) as RemoteAskFollowUp[];
  const followupsByHistoryId = new Map<string, AskFollowUp[]>();
  for (const row of followups) {
    const list = followupsByHistoryId.get(row.history_id) ?? [];
    list.push({
      id: row.client_id,
      question: row.question,
      answer: row.answer,
      passages: asPassages(row.passages),
      createdAt: toMs(row.created_at),
    });
    followupsByHistoryId.set(row.history_id, list);
  }

  return {
    profile: remoteProfileToLocal(profile as RemoteProfile | null),
    preferences: preferences as RemotePreferences | null,
    progress: progress as RemoteProgress | null,
    library: remoteLibrary,
    activeDays: ((activeDays ?? []) as { day: string }[])
      .map(row => row.day)
      .filter((day): day is string => typeof day === 'string'),
    tombstones: ((tombstones ?? []) as RemoteTombstone[])
      .map(row => asPendingRemoteDelete(row.payload))
      .filter((value): value is PendingRemoteDelete => value !== null),
    askHistory: histories.map(row => ({
      id: row.client_id,
      question: row.question,
      answer: row.answer,
      passages: asPassages(row.passages),
      translation: row.translation as AskHistoryItem['translation'],
      createdAt: toMs(row.created_at),
      followUps: (followupsByHistoryId.get(row.id) ?? []).sort((a, b) => a.createdAt - b.createdAt),
    })),
  };
}

async function pushProfile(userId: string, profile: OnboardingProfile | null) {
  if (!profile) return;
  await checkedQuery(
    'upsert profile',
    supabase.from('profiles').upsert({
      id: userId,
      display_name: profile.name,
      onboarding_reason: profile.reason,
      onboarding_experience: profile.experience,
      onboarding_needs: profile.needs,
      custom_reason: profile.customReason ?? null,
      custom_need: profile.customNeed ?? null,
      completed_at: toIso(profile.completedAt),
    }),
  );
}

async function pushPreferences(userId: string) {
  const [translation, notification, readerSettings] = await Promise.all([
    readTranslationData(),
    readNotificationPreferenceData(),
    readReaderSettingsData(),
  ]);
  await checkedQuery(
    'upsert preferences',
    supabase.from('user_preferences').upsert({
      user_id: userId,
      bible_translation: translation,
      notification_preference: notification,
      reader_theme: readerSettings.theme,
      reader_font: readerSettings.font,
      reader_font_size: readerSettings.fontSize,
      reader_line_spacing: readerSettings.lineSpacing,
      reader_layout: readerSettings.layout,
    }),
  );
}

async function pushProgress(userId: string) {
  const lastRead = await readLastReadData();
  await checkedQuery(
    'upsert reading progress',
    supabase.from('reading_progress').upsert({
      user_id: userId,
      book_id: lastRead.bookId,
      chapter: lastRead.chapter,
    }),
  );
}

async function pushActiveDays(userId: string, days: string[]) {
  if (!days.length) return;
  await checkedQuery(
    'upsert active days',
    supabase.from('active_days').upsert(
      days.map(day => ({ user_id: userId, day })),
      { onConflict: 'user_id,day', ignoreDuplicates: true },
    ),
  );
}

async function pushLibrary(userId: string, data: LibraryData) {
  await allSettledOrThrow([
    data.highlights.length
      ? checkedQuery(
          'upsert highlights',
          supabase.from('highlights').upsert(
            data.highlights.map(item => ({
              client_id: item.id,
              user_id: userId,
              book_id: item.bookId,
              book_name: item.bookName,
              chapter: item.chapter,
              verse: item.verse,
              verse_end: item.verseEnd ?? null,
              verse_text: item.verseText,
              color: item.color,
              translation: item.translation,
              saved_at: toIso(item.savedAt),
            })),
            { onConflict: 'user_id,book_id,chapter,verse,translation' },
          ),
        )
      : Promise.resolve(),
    data.notes.length
      ? checkedQuery(
          'upsert notes',
          supabase.from('notes').upsert(
            data.notes.map(item => ({
              client_id: item.id,
              user_id: userId,
              book_id: item.bookId,
              book_name: item.bookName,
              chapter: item.chapter,
              verse: item.verse,
              verse_end: item.verseEnd ?? null,
              verse_numbers: item.verseNumbers ?? null,
              verse_text: item.verseText,
              note_text: item.noteText,
              translation: item.translation,
              saved_at: toIso(item.savedAt),
            })),
            { onConflict: 'user_id,book_id,chapter,verse,translation' },
          ),
        )
      : Promise.resolve(),
    data.reflections.length
      ? checkedQuery(
          'upsert reflections',
          supabase.from('reflections').upsert(
            data.reflections.map(item => ({
              client_id: item.id,
              user_id: userId,
              book_id: item.bookId,
              book_name: item.bookName,
              chapter: item.chapter,
              chapter_text: item.chapterText,
              questions: item.questions,
              answers: item.answers,
              translation: item.translation,
              saved_at: toIso(item.savedAt),
            })),
            { onConflict: 'user_id,client_id' },
          ),
        )
      : Promise.resolve(),
    data.insights.length
      ? checkedQuery(
          'upsert saved insights',
          supabase.from('saved_insights').upsert(
            data.insights.map(item => ({
              client_id: item.id,
              user_id: userId,
              question: item.question,
              answer: item.answer,
              passages: item.passages,
              translation: item.translation,
              source: item.source ?? null,
              chat: item.chat ?? null,
              saved_at: toIso(item.savedAt),
            })),
            { onConflict: 'user_id,client_id' },
          ),
        )
      : Promise.resolve(),
  ]);
}

async function pushAskHistory(userId: string, items: AskHistoryItem[]) {
  if (!items.length) return;

  const historyRows = items.map(item => ({
    client_id: item.id,
    user_id: userId,
    question: item.question,
    answer: item.answer,
    passages: item.passages,
    translation: item.translation,
    created_at: toIso(item.createdAt),
  }));

  const data = await checkedQuery(
    'upsert ask history',
    supabase
      .from('ask_history')
      .upsert(historyRows, { onConflict: 'user_id,client_id' })
      .select('id, client_id'),
  );

  const serverIdByClientId = new Map((data ?? []).map(row => [row.client_id, row.id]));
  const followupRows = items.flatMap(item => {
    const historyId = serverIdByClientId.get(item.id);
    if (!historyId) return [];
    return item.followUps.map(followUp => ({
      client_id: followUp.id,
      history_id: historyId,
      user_id: userId,
      question: followUp.question,
      answer: followUp.answer,
      passages: followUp.passages ?? [],
      created_at: toIso(followUp.createdAt),
    }));
  });

  if (followupRows.length) {
    await checkedQuery(
      'upsert ask follow-ups',
      supabase
        .from('ask_followups')
        .upsert(followupRows, { onConflict: 'user_id,client_id' }),
    );
  }
}

// Record this device's deletions as durable, account-scoped server tombstones
// so every other device learns of them on its next sync and never resurrects
// the removed item. Keyed by the deletion's stable id, so re-deleting an item or
// re-running "clear all" upserts in place rather than accumulating rows.
async function pushTombstones(userId: string, deletions: PendingRemoteDelete[]) {
  if (!deletions.length) return;
  await checkedQuery(
    'record sync tombstones',
    supabase.from('sync_tombstones').upsert(
      deletions.map(deletion => ({
        user_id: userId,
        id: deletion.id,
        kind: deletion.kind,
        payload: deletion,
      })),
      { onConflict: 'user_id,id' },
    ),
  );
}

async function executePendingDelete(userId: string, deletion: PendingRemoteDelete) {
  switch (deletion.kind) {
    case 'clientId':
      await checkedQuery(
        `delete ${deletion.table} item`,
        supabase
          .from(deletion.table)
          .delete()
          .eq('user_id', userId)
          .eq('client_id', deletion.clientId),
      );
      break;
    case 'highlight':
      await checkedQuery(
        'delete highlight',
        supabase
          .from('highlights')
          .delete()
          .eq('user_id', userId)
          .eq('book_id', deletion.bookId)
          .eq('chapter', deletion.chapter)
          .eq('verse', deletion.verse)
          .eq('translation', deletion.translation),
      );
      break;
    case 'note':
      await checkedQuery(
        'delete note',
        supabase
          .from('notes')
          .delete()
          .eq('user_id', userId)
          .eq('client_id', deletion.clientId),
      );
      break;
    case 'clearAskHistory':
      await checkedQuery(
        'clear ask history',
        supabase.from('ask_history').delete().eq('user_id', userId),
      );
      break;
    case 'clearLibrary':
      await Promise.all((['highlights', 'notes', 'reflections', 'saved_insights'] as const).map(
        table => checkedQuery(
          `clear ${table}`,
          supabase.from(table).delete().eq('user_id', userId),
        ),
      ));
      break;
  }
}

// The road's quizzes and detours (lib/journey/roadStops.ts). Grow-only, so
// pull → union into the device copy → send only what the server lacks. The
// RPC unions on the server too, so two devices pushing at once can't drop
// each other's stops. Runs beside the main pass so a failure here never stops
// the library from syncing; it is raised once the main pass has committed,
// which puts the whole pass on the normal backoff retry.
async function syncRoadStops(userId: string) {
  const rows = await checkedQuery(
    'fetch road stops',
    supabase.from('road_stops').select('stop_key, done_at, read_keys').eq('user_id', userId),
  );
  if (!isActiveLocalDataUser(userId)) return;
  const remote = roadStopsFromRows((rows ?? []) as RoadStopRow[]);
  const merged = await mergeSyncedRoadStops(remote);
  if (!isActiveLocalDataUser(userId)) return;
  const push = roadStopsToPush(merged, remote);
  if (!push.length) return;
  const { error } = await supabase.rpc('merge_road_stops', { p_stops: push });
  if (error) throw new Error(`Road stops push failed: ${error.message}`);
}

async function syncUserDataInner(userId: string) {
  const roadStopsPass = syncRoadStops(userId).then(
    () => null,
    (error: unknown) => (error instanceof Error ? error : new Error(String(error))),
  );
  const [
    storedProfile,
    storedLibrary,
    storedAskHistory,
    remote,
    dirtySnapshot,
    pendingDeleteSnapshot,
    localActiveDays,
  ] = await Promise.all([
    readOnboardingProfile(),
    readLibraryData(),
    readAskHistoryData(),
    fetchRemoteData(userId),
    readDirtyVersions(userId),
    readPendingDeletes(userId),
    readLocalActiveDays(userId),
  ]);
  const localProfile = storedProfile;
  const localLibrary = storedLibrary;
  const localAskHistory = storedAskHistory;
  // Deletions are durable and account-scoped: this device's not-yet-committed
  // local queue PLUS every tombstone recorded by any device. Applying the union
  // to both the local copy and the freshly-fetched remote — before merging — is
  // what stops a stale device from resurrecting an item another device deleted.
  const allDeletes = [...pendingDeleteSnapshot, ...remote.tombstones];
  const filteredLocal = applyPendingDeletes(
    localLibrary,
    localAskHistory,
    allDeletes,
  );
  const filteredRemote = applyPendingDeletes(
    remote.library,
    remote.askHistory,
    allDeletes,
  );

  // A complete local profile paired with an incomplete/missing cloud profile is
  // the new-account bootstrap case. The auth trigger creates placeholder profile
  // and preference rows, so those local onboarding values must seed both rows.
  // In every established account, however, a clean local scalar is only a cache:
  // the fetched cloud row wins even during a library-triggered background pass.
  const bootstrapLocalScalars = !!localProfile && !remote.profile;
  const mergedProfile =
    remote.profile && !dirtySnapshot.profile && !bootstrapLocalScalars
      ? remote.profile
      : localProfile ?? remote.profile;
  const mergedLibrary = mergeLibrary(filteredLocal.library, filteredRemote.library);
  const mergedAskHistory = mergeAskHistory(filteredLocal.askHistory, filteredRemote.askHistory);
  // The streak day-log is a grow-only set: union local and remote and keep the
  // most recent ones. No dirty-tracking or last-write-wins — union never loses a
  // day, so this is safe to run on every pass in either direction.
  const mergedActiveDays = [...new Set([...localActiveDays, ...remote.activeDays])]
    .sort()
    .slice(-ACTIVE_DAYS_CAP);
  const activeDaysChanged = mergedActiveDays.length !== new Set(localActiveDays).size;

  // Re-read local state immediately before writing back. Anything the user did
  // WHILE this pass was in flight is invisible to the snapshots read at the top,
  // and writing those back with notify=true would clobber it:
  //   • an ADD (new highlight/note/insight/ask) isn't in `mergedLibrary`, so the
  //     write-back would erase it from storage — and since the follow-up sync
  //     re-reads storage, erase it for good. Folding the fresh local read into
  //     the merge (byNewest union) keeps it.
  //   • a DELETE isn't in `pendingDeleteSnapshot`, so its item is still present
  //     in the merge and would flash back into the reader (and reach the server)
  //     until the follow-up sync. Re-applying the current delete queue drops it.
  // This shrinks the race window to the near-synchronous gap between these reads
  // and the writes below. Used for both the local write and the push so local
  // and remote stay consistent. Mid-sync deletes stay queued (only the top-of-
  // pass snapshot ids are cleared), so the follow-up pass still deletes remotely.
  const [latestLibrary, latestAskHistory, latestDeletes, latestDirty] = await Promise.all([
    readLibraryData(),
    readAskHistoryData(),
    readPendingDeletes(userId),
    readDirtyVersions(userId),
  ]);
  const freshDeletes = [...latestDeletes, ...remote.tombstones];
  const reconciled = applyPendingDeletes(
    mergeLibrary(latestLibrary, mergedLibrary),
    mergeAskHistory(latestAskHistory, mergedAskHistory),
    freshDeletes,
  );
  const reconciledLibrary = reconciled.library;
  const reconciledAskHistory = reconciled.askHistory;

  const profileAction = resolveScalarSyncAction({
    remoteExists: !!remote.profile,
    bootstrapLocal: bootstrapLocalScalars,
    dirtyAtStart: dirtySnapshot.profile,
    dirtyNow: latestDirty.profile,
  });
  const preferencesAction = resolveScalarSyncAction({
    remoteExists: !!remote.preferences,
    bootstrapLocal: bootstrapLocalScalars,
    dirtyAtStart: dirtySnapshot.preferences,
    dirtyNow: latestDirty.preferences,
  });
  const progressAction = resolveScalarSyncAction({
    remoteExists: !!remote.progress,
    bootstrapLocal: false,
    dirtyAtStart: dirtySnapshot.progress,
    dirtyNow: latestDirty.progress,
  });

  // Profile hydration is delayed until after the second dirty read for the same
  // reason as preferences/progress below: a profile edit can land while the
  // remote fetch is in flight. Content comparison avoids re-saving (and
  // re-notifying) an identical remote profile on every library sync.
  if (
    profileAction.applyRemote &&
    remote.profile &&
    !profilesHaveSameContent(localProfile, remote.profile)
  ) {
    await saveOnboardingProfile({
      name: remote.profile.name,
      reason: remote.profile.reason,
      experience: remote.profile.experience,
      needs: remote.profile.needs,
      customReason: remote.profile.customReason,
      customNeed: remote.profile.customNeed,
    });
  }

  await Promise.all([
    writeLibraryData(reconciledLibrary),
    writeAskHistoryData(reconciledAskHistory),
    activeDaysChanged
      ? AsyncStorage.setItem(activeDaysKey(userId), JSON.stringify(mergedActiveDays))
      : Promise.resolve(),
    preferencesAction.applyRemote &&
    isTranslation(remote.preferences?.bible_translation)
      ? writeTranslationData(remote.preferences.bible_translation)
      : Promise.resolve(),
    preferencesAction.applyRemote &&
    (remote.preferences?.notification_preference === 'off' ||
    remote.preferences?.notification_preference === 'daily' ||
    remote.preferences?.notification_preference === 'weekly')
      ? writeNotificationPreferenceData(
          // 'weekly' is a removed legacy value — normalize it to 'daily'.
          remote.preferences.notification_preference === 'off' ? 'off' : 'daily',
        )
      : Promise.resolve(),
    preferencesAction.applyRemote && remote.preferences
      ? writeReaderSettingsData({
          theme: remote.preferences.reader_theme === 'dark' ? 'dark' : 'light',
          font:
            remote.preferences.reader_font === 'sourceSerif' ||
            remote.preferences.reader_font === 'system'
              ? remote.preferences.reader_font
              : 'newsreader',
          fontSize: remote.preferences.reader_font_size ?? 20,
          lineSpacing: remote.preferences.reader_line_spacing ?? 12,
          // NULL = the reader never chose (rows predating the toggle carried the
          // old DB default 'verses' and silently overrode the app's paragraph
          // default on every sync). Only an explicit 'verses' hydrates as verses.
          layout: remote.preferences.reader_layout === 'verses' ? 'verses' : 'paragraph',
        })
      : Promise.resolve(),
    progressAction.applyRemote && remote.progress
      ? writeLastReadData({ bookId: remote.progress.book_id, chapter: remote.progress.chapter })
      : Promise.resolve(),
  ]);

  // Deletes are applied before upserts. This ordering matters for "clear all":
  // running them concurrently could delete rows that this same sync just wrote.
  // The matching server tombstones are recorded in the same phase so other
  // devices learn of the deletion; the local queue entry is only cleared once
  // this whole sync commits, so a crash before the tombstone lands just retries.
  await allSettledOrThrow([
    ...pendingDeleteSnapshot.map(deletion => executePendingDelete(userId, deletion)),
    pushTombstones(userId, pendingDeleteSnapshot),
  ]);

  await allSettledOrThrow([
    profileAction.pushLocal
      ? readOnboardingProfile().then(profile => pushProfile(userId, profile ?? mergedProfile))
      : Promise.resolve(),
    preferencesAction.pushLocal ? pushPreferences(userId) : Promise.resolve(),
    progressAction.pushLocal ? pushProgress(userId) : Promise.resolve(),
    pushLibrary(userId, reconciledLibrary),
    pushAskHistory(userId, reconciledAskHistory),
    pushActiveDays(userId, mergedActiveDays),
  ]);

  await Promise.all([
    clearCompletedDirtyAreas(userId, dirtySnapshot),
    clearCompletedDeletes(
      userId,
      new Set(pendingDeleteSnapshot.map(deletion => deletion.id)),
    ),
  ]);

  const roadStopsError = await roadStopsPass;
  if (roadStopsError) throw roadStopsError;
  return !await hasPendingSyncWork(userId);
}

export function syncUserData(userId: string, hydrateAccountState = true): Promise<void> {
  if (!isActiveLocalDataUser(userId)) return Promise.resolve();

  const syncKey = userId;
  const running = runningSyncs.get(syncKey);
  if (running) {
    if (hydrateAccountState) pendingHydrationUsers.add(userId);
    return running;
  }

  setSyncState({ status: 'syncing', lastError: null });

  const next = syncUserDataInner(userId)
    .then(async fullyClean => {
      if (!fullyClean) {
        scheduleUserSync(userId, 0);
        return;
      }
      const now = Date.now();
      await AsyncStorage.setItem(lastSyncedAtKey(userId), String(now));
      retryAttempts.delete(userId);
      const retryTimer = retryTimers.get(userId);
      if (retryTimer) clearTimeout(retryTimer);
      retryTimers.delete(userId);
      setSyncState({ status: 'synced', lastSyncedAt: now, lastError: null });
    })
    .catch(error => {
      recordSyncFailure(userId, error);
    })
    .finally(() => {
      runningSyncs.delete(syncKey);
      // The coalesced re-run must go through the tracked timer map. A raw
      // setTimeout survives the scope barrier and can fire in the gap between
      // the barrier resolving and the namespace flip, starting a full sync for
      // the outgoing user that then reads and writes the next account's data.
      if (pendingHydrationUsers.delete(userId)) {
        scheduleUserSync(userId, 0, true);
      }
    });

  runningSyncs.set(syncKey, next);
  return next;
}

function scheduleUserSync(userId: string, delayMs: number, hydrateAccountState = false) {
  if (!isActiveLocalDataUser(userId)) return;
  const existing = pendingTimers.get(userId);
  if (existing) clearTimeout(existing);
  pendingTimers.set(userId, setTimeout(() => {
    pendingTimers.delete(userId);
    syncUserData(userId, hydrateAccountState);
  }, delayMs));
}

function scheduleRetry(userId: string) {
  if (!isActiveLocalDataUser(userId)) return;
  if (retryTimers.has(userId)) return;
  const attempt = retryAttempts.get(userId) ?? 0;
  retryAttempts.set(userId, attempt + 1);
  retryTimers.set(userId, setTimeout(() => {
    retryTimers.delete(userId);
    syncUserData(userId, false);
  }, retryDelayMs(attempt)));
}

export function scheduleUserDataSync(userId: string) {
  if (!isActiveLocalDataUser(userId)) return;
  markDirtyAreas(userId, ['library', 'askHistory'])
    .then(() => scheduleUserSync(userId, 600))
    .catch(error => recordSyncFailure(userId, error));
}

export async function clearLocalUserDataForSignOut() {
  await prepareUserDataSyncForScope(null);
}

// Full local wipe for permanent deletion. The explicit id prevents an auth
// event from redirecting cleanup into the next active namespace.
export async function clearLocalUserDataForAccountDeletion(userId?: string) {
  const deletedUserId = userId ?? getActiveLocalDataUserId();
  await prepareUserDataSyncForScope(null);
  if (!deletedUserId) {
    await setOnboardingCompleted(false);
    return;
  }

  await Promise.all([
    clearLocalDataScope(deletedUserId),
    AsyncStorage.removeItem(lastSyncedAtKey(deletedUserId)).catch(() => {}),
    AsyncStorage.removeItem(dirtyAreasKey(deletedUserId)).catch(() => {}),
    AsyncStorage.removeItem(pendingDeletesKey(deletedUserId)).catch(() => {}),
    AsyncStorage.removeItem(LEGACY_LAST_SYNCED_USER_KEY).catch(() => {}),
    setOnboardingCompleted(false),
  ]);
}

async function syncDirtyArea(
  userId: string,
  area: DirtyArea,
  push: () => Promise<void>,
) {
  if (!isActiveLocalDataUser(userId)) return;
  const run = (async () => {
    try {
      const dirty = await markDirtyAreas(userId, [area]);
      const snapshot: DirtyVersions = { [area]: dirty[area] };

      // A full reconciliation already in flight will read the dirty marker and
      // preserve the local value. Queue a follow-up so a change made after that
      // reconciliation's snapshot is not stranded.
      if (runningSyncs.has(userId)) {
        scheduleUserSync(userId, 600);
        return;
      }

      // The scope can move (sign-out, account switch) while the marker write
      // was in flight. push() reads local data through the ambient scope, so
      // past this point it would read the NEXT namespace's values and upsert
      // them under this userId. Aborting loses nothing: the dirty marker stays
      // set, so this user's next sync still pushes the real value.
      if (!isActiveLocalDataUser(userId)) return;

      setSyncState({ status: 'syncing', lastError: null });
      await push();
      await clearCompletedDirtyAreas(userId, snapshot);

      if (await hasPendingSyncWork(userId)) {
        scheduleUserSync(userId, 600);
        return;
      }

      const now = Date.now();
      await AsyncStorage.setItem(lastSyncedAtKey(userId), String(now));
      retryAttempts.delete(userId);
      if (!isActiveLocalDataUser(userId)) return;
      setSyncState({ status: 'synced', lastSyncedAt: now, lastError: null });
    } catch (error) {
      recordSyncFailure(userId, error);
    }
  })();
  runningAreaSyncs.add(run);
  try {
    await run;
  } finally {
    runningAreaSyncs.delete(run);
  }
}

export async function syncLocalProfile(userId: string) {
  await syncDirtyArea(
    userId,
    'profile',
    async () => pushProfile(userId, await readOnboardingProfile()),
  );
}

export async function syncLocalPreferences(userId: string) {
  await syncDirtyArea(userId, 'preferences', () => pushPreferences(userId));
}

export async function syncLocalProgress(userId: string) {
  await syncDirtyArea(userId, 'progress', () => pushProgress(userId));
}

async function queueRemoteDelete(
  userId: string,
  area: 'library' | 'askHistory',
  deletion: PendingRemoteDelete,
) {
  try {
    await Promise.all([
      enqueuePendingDelete(userId, deletion),
      markDirtyAreas(userId, [area]),
    ]);
    // Local persistence in the calling hook is also asynchronous. Debouncing
    // prevents the retry from reading the pre-delete local snapshot.
    scheduleUserSync(userId, 600);
  } catch (error) {
    recordSyncFailure(userId, error);
  }
}

export async function deleteRemoteByClientId(
  userId: string,
  table: 'reflections' | 'saved_insights' | 'ask_history',
  clientId: string,
) {
  await queueRemoteDelete(
    userId,
    table === 'ask_history' ? 'askHistory' : 'library',
    {
      id: `clientId:${table}:${clientId}`,
      kind: 'clientId',
      table,
      clientId,
    },
  );
}

export async function deleteRemoteHighlight(
  userId: string,
  bookId: string,
  chapter: number,
  verse: number,
  translation: string,
) {
  const before = Date.now();
  await queueRemoteDelete(userId, 'library', {
    id: `highlight:${bookId}:${chapter}:${verse}:${translation}`,
    kind: 'highlight',
    bookId,
    chapter,
    verse,
    translation,
    before,
  });
}

export async function deleteRemoteNote(userId: string, clientId: string) {
  const before = Date.now();
  await queueRemoteDelete(userId, 'library', {
    id: `note:${clientId}`,
    kind: 'note',
    clientId,
    before,
  });
}

export async function clearRemoteAskHistory(userId: string) {
  await queueRemoteDelete(userId, 'askHistory', {
    id: 'clearAskHistory',
    kind: 'clearAskHistory',
    before: Date.now(),
  });
}

export async function clearRemoteLibrary(userId: string) {
  await queueRemoteDelete(userId, 'library', {
    id: 'clearLibrary',
    kind: 'clearLibrary',
    before: Date.now(),
  });
}
