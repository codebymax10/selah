import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Settings } from 'react-native';
import { flushLocalDataWrites } from '@/lib/localDataWrites';
import {
  localDataScopeName,
  localDataUserId,
  PENDING_LOCAL_DATA_SCOPE,
  resolveOnboardingCompleted,
  scopedLocalDataKey,
  shouldTransferPendingData,
} from '@/lib/localDataScopeCore';

const LEGACY_MIGRATION_KEY = 'selah_local_scope_migration_v1';
const SCOPE_INITIALIZED_KEY = '__initialized__';
export const ONBOARDING_COMPLETED_KEY = 'selah_onboarding_completed_v1';
const ONBOARDING_COMPLETION_PENDING_KEY = 'selah_onboarding_completion_pending_v1';

// Every value containing account- or guest-specific app state. Keeping this
// inventory in one place makes migration, deletion, and account switching use
// the same isolation boundary.
export const ACCOUNT_SCOPED_STORAGE_KEYS = [
  'bible_highlights_v2',
  'bible_notes_v1',
  'bible_reflections_v1',
  'bible_saved_insights_v1',
  'bible_ask_recent_v1',
  'bible_reading_history_v1',
  'bible_translation',
  'bible_last_read_v1',
  'bible_reader_settings_v1',
  'selah_notification_preference',
  'selah_notification_rhythm',
  'selah_journey_v1',
  'selah_journey_sync_v1',
  'selah_onboarding_profile_v2',
  'selah_first_reading_v1',
  'selah_journey_positions_v1',
  'selah_active_days_v1',
  'selah_widget_choice_v1',
  'selah_road_stops_v1',
] as const;

const LEGACY_LAST_BOOK_KEY = 'bible_last_book';
const LEGACY_LAST_CHAPTER_KEY = 'bible_last_chapter';
const LEGACY_NOTIFICATION_ENABLED_KEY = 'selah_notifications_enabled';

let activeScope = PENDING_LOCAL_DATA_SCOPE;
let scopeGeneration = 0;
let activationQueue: Promise<void> = Promise.resolve();

function parseStored(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function readLegacySetting(key: string): unknown {
  // React Native exposes Settings on Android but implements it as a warning-only
  // stub. The migration loop calls this for every scoped key, which floods debug
  // builds with warnings just as Home is revealed. Legacy Settings data only
  // ever existed on iOS, so Android should skip the bridge entirely.
  if (Platform.OS !== 'ios') return null;
  try {
    return Settings.get(key);
  } catch {
    return null;
  }
}

export function getActiveLocalDataScope(): string {
  return activeScope;
}

// A callback belongs to one activation, even if the reader later returns to
// the same account. Never let an old async continuation address a new scope.
export function captureLocalDataOwner(): () => boolean {
  const scope = activeScope;
  const generation = scopeGeneration;
  return () => scope === activeScope && generation === scopeGeneration;
}

export function getActiveLocalDataUserId(): string | null {
  return localDataUserId(activeScope);
}

export function isActiveLocalDataUser(userId: string): boolean {
  return activeScope === localDataScopeName(userId);
}

export function scopedStorageKey(baseKey: string, scope = activeScope): string {
  return scopedLocalDataKey(baseKey, scope);
}

export function scopedUserStorageKey(baseKey: string, userId: string): string {
  return scopedStorageKey(baseKey, localDataScopeName(userId));
}

async function migrateLegacyStorage(targetScope: string) {
  const migrationOwner = await AsyncStorage.getItem(LEGACY_MIGRATION_KEY);
  if (migrationOwner) return;

  for (const baseKey of ACCOUNT_SCOPED_STORAGE_KEYS) {
    const targetKey = scopedStorageKey(baseKey, targetScope);
    if (await AsyncStorage.getItem(targetKey)) continue;

    const asyncValue = await AsyncStorage.getItem(baseKey);
    if (asyncValue !== null) {
      await AsyncStorage.setItem(targetKey, asyncValue);
      continue;
    }

    const settingsValue = readLegacySetting(baseKey);
    if (settingsValue !== null && settingsValue !== undefined) {
      const parsed = typeof settingsValue === 'string'
        ? parseStored(settingsValue)
        : settingsValue;
      await AsyncStorage.setItem(targetKey, JSON.stringify(parsed));
    }
  }

  const lastReadKey = scopedStorageKey('bible_last_read_v1', targetScope);
  if (!(await AsyncStorage.getItem(lastReadKey))) {
    const bookId = readLegacySetting(LEGACY_LAST_BOOK_KEY);
    const chapter = readLegacySetting(LEGACY_LAST_CHAPTER_KEY);
    if (typeof bookId === 'string' && typeof chapter === 'number' && chapter > 0) {
      await AsyncStorage.setItem(lastReadKey, JSON.stringify({ bookId, chapter }));
    }
  }

  const notificationKey = scopedStorageKey('selah_notification_preference', targetScope);
  if (
    !(await AsyncStorage.getItem(notificationKey))
    && readLegacySetting(LEGACY_NOTIFICATION_ENABLED_KEY) === true
  ) {
    await AsyncStorage.setItem(notificationKey, JSON.stringify('daily'));
  }

  const profile = await AsyncStorage.getItem(
    scopedStorageKey('selah_onboarding_profile_v2', targetScope),
  );
  if (profile) await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');

  await AsyncStorage.multiRemove([...ACCOUNT_SCOPED_STORAGE_KEYS]);
  await AsyncStorage.setItem(scopedStorageKey(SCOPE_INITIALIZED_KEY, targetScope), 'true');
  await AsyncStorage.setItem(LEGACY_MIGRATION_KEY, targetScope);
}

async function movePendingDataToUser(targetScope: string) {
  const pendingKeys = ACCOUNT_SCOPED_STORAGE_KEYS.map(
    key => scopedStorageKey(key, PENDING_LOCAL_DATA_SCOPE),
  );
  const targetKeys = ACCOUNT_SCOPED_STORAGE_KEYS.map(key => scopedStorageKey(key, targetScope));
  const [pendingValues, targetInitialized] = await Promise.all([
    AsyncStorage.multiGet(pendingKeys),
    AsyncStorage.getItem(scopedStorageKey(SCOPE_INITIALIZED_KEY, targetScope)),
  ]);

  if (shouldTransferPendingData(activeScope, localDataUserId(targetScope), !!targetInitialized)) {
    const targetValues = await AsyncStorage.multiGet(targetKeys);
    const existingTargetKeys = new Set(
      targetValues.filter(([, value]) => value !== null).map(([key]) => key),
    );
    const copies = pendingValues
      .filter((entry): entry is [string, string] => entry[1] !== null)
      .map(([pendingKey, value]) => {
        const baseKey = pendingKey.slice(pendingKey.lastIndexOf(':') + 1);
        return [scopedStorageKey(baseKey, targetScope), value] as [string, string];
      })
      .filter(([targetKey]) => !existingTargetKeys.has(targetKey));
    if (copies.length) await AsyncStorage.multiSet(copies);
  }

  // Pending state belongs to the one onboarding/auth attempt that created it.
  // Once an authenticated identity exists it must never be offered to a later
  // account on the same device.
  await AsyncStorage.multiRemove(pendingKeys);
}

/**
 * Selects the only namespace that storage helpers may access. Callers serialize
 * transitions and do not render data-consuming screens until this resolves.
 */
export function activateLocalDataScope(userId: string | null): Promise<void> {
  const targetScope = localDataScopeName(userId);
  const activation = activationQueue.then(async () => {
    await flushLocalDataWrites();
    const previousScope = activeScope;
    await migrateLegacyStorage(targetScope);
    if (
      shouldTransferPendingData(previousScope, userId, false)
    ) {
      await movePendingDataToUser(targetScope);
    }
    await AsyncStorage.setItem(scopedStorageKey(SCOPE_INITIALIZED_KEY, targetScope), 'true');
    activeScope = targetScope;
    scopeGeneration += 1;
  });
  // The caller sees the rejection, but the queue itself must absorb it: a
  // rejected link would fail every later activation instantly — including the
  // recovery screen's retries — leaving the app unusable until force-quit.
  activationQueue = activation.catch(() => {});
  return activation;
}

export async function clearLocalDataScope(userId?: string | null) {
  const scope = userId === undefined ? activeScope : localDataScopeName(userId);
  await flushLocalDataWrites();
  await AsyncStorage.multiRemove(
    [
      ...ACCOUNT_SCOPED_STORAGE_KEYS.map(key => scopedStorageKey(key, scope)),
      scopedStorageKey(SCOPE_INITIALIZED_KEY, scope),
    ],
  );
}

/**
 * `permanentAccount` means a NON-ANONYMOUS session — never merely "a session
 * exists". Guests are minted at boot, so passing `!!user` here would complete a
 * staged onboarding the moment the profile was written, before (or despite) the
 * provider sign-in it was staged for.
 */
export async function readOnboardingCompleted(permanentAccount = false): Promise<boolean> {
  const [completed, pending, profile] = await Promise.all([
    AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY),
    AsyncStorage.getItem(ONBOARDING_COMPLETION_PENDING_KEY),
    AsyncStorage.getItem(scopedStorageKey('selah_onboarding_profile_v2')),
  ]);
  const resolved = resolveOnboardingCompleted(
    completed === 'true',
    profile !== null,
    pending === 'true',
    permanentAccount,
  );
  if (resolved && (completed !== 'true' || pending === 'true')) {
    await setOnboardingCompleted(true);
  }
  return resolved;
}

export async function setOnboardingCompleted(completed: boolean) {
  if (completed) {
    // Clear the pending guard first. If the app stops between these writes,
    // readOnboardingCompleted can still recover completion from the profile.
    await AsyncStorage.removeItem(ONBOARDING_COMPLETION_PENDING_KEY);
    await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
  } else {
    await AsyncStorage.multiRemove([
      ONBOARDING_COMPLETED_KEY,
      ONBOARDING_COMPLETION_PENDING_KEY,
    ]);
  }
}

export async function setOnboardingCompletionPending() {
  await AsyncStorage.setItem(ONBOARDING_COMPLETION_PENDING_KEY, 'true');
}
