import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { isTranslation } from '@/constants/BibleBooks';
import {
  notifyLocalData,
  readAskHistoryData,
  readLastReadData,
  readLibraryData,
  readNotificationPreferenceData,
  readReaderSettingsData,
  readTranslationData,
  writeAskHistoryData,
  clearReadingHistoryData,
  writeJourneyData,
  writeLastReadData,
  writeLibraryData,
  writeNotificationPreferenceData,
  writeReaderSettingsData,
  writeTranslationData,
  type LibraryData,
} from '@/lib/localDataStore';
import { EMPTY_JOURNEY_STATE } from '@/lib/journey/types';
import {
  clearOnboardingProfile,
  readOnboardingProfile,
  saveOnboardingProfile,
  type OnboardingProfile,
} from '@/lib/useOnboardingProfile';
import { clearStreakData } from '@/lib/useStreak';
import type { AskFollowUp, AskHistoryItem } from '@/lib/useAskHistory';
import type {
  SavedHighlight,
  SavedInsight,
  SavedNote,
  SavedReflection,
} from '@/lib/useLibrary';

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
  created_at: string | null;
};

const LAST_SYNCED_USER_KEY = 'selah_last_synced_user_id';
const LAST_SYNCED_AT_KEY = 'selah_last_synced_at';
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const runningSyncs = new Map<string, Promise<void>>();

// ── Observable sync status (for the Account screen) ─────────────────────────
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
export type SyncState = { status: SyncStatus; lastSyncedAt: number | null };

let syncState: SyncState = { status: 'idle', lastSyncedAt: null };
const syncListeners = new Set<(s: SyncState) => void>();

// Hydrate the last-synced time once at startup so the UI can show it immediately.
AsyncStorage.getItem(LAST_SYNCED_AT_KEY)
  .then(value => {
    const ts = value ? Number(value) : NaN;
    if (Number.isFinite(ts)) setSyncState({ lastSyncedAt: ts });
  })
  .catch(() => {});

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
const EMPTY_LIBRARY: LibraryData = { highlights: [], notes: [], reflections: [], insights: [] };
const DEFAULT_LAST_READ = { bookId: 'genesis', chapter: 1 };
const DEFAULT_READER_SETTINGS = {
  theme: 'light' as const,
  font: 'newsreader' as const,
  fontSize: 20,
  lineSpacing: 12,
};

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
  for (const item of [...local, ...remote]) {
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
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('reading_progress').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('highlights').select('*').eq('user_id', userId),
    supabase.from('notes').select('*').eq('user_id', userId),
    supabase.from('reflections').select('*').eq('user_id', userId),
    supabase.from('saved_insights').select('*').eq('user_id', userId),
    supabase.from('ask_history').select('*').eq('user_id', userId),
    supabase.from('ask_followups').select('*').eq('user_id', userId),
  ]);

  const error = profile.error
    ?? preferences.error
    ?? progress.error
    ?? highlights.error
    ?? notes.error
    ?? reflections.error
    ?? insights.error
    ?? askHistory.error
    ?? askFollowups.error;
  if (error) throw error;

  const remoteLibrary: LibraryData = {
    highlights: ((highlights.data ?? []) as RemoteHighlight[]).map(row => ({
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
    notes: ((notes.data ?? []) as RemoteNote[]).map(row => ({
      id: row.client_id,
      bookId: row.book_id,
      bookName: row.book_name,
      chapter: row.chapter,
      verse: row.verse,
      verseText: row.verse_text,
      noteText: row.note_text,
      translation: row.translation,
      savedAt: toMs(row.saved_at),
    })),
    reflections: ((reflections.data ?? []) as RemoteReflection[]).map(row => ({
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
    insights: ((insights.data ?? []) as RemoteInsight[]).map(row => ({
      id: row.client_id,
      question: row.question,
      answer: row.answer,
      passages: asPassages(row.passages),
      translation: row.translation,
      savedAt: toMs(row.saved_at),
    })),
  };

  const histories = (askHistory.data ?? []) as RemoteAskHistory[];
  const followups = (askFollowups.data ?? []) as RemoteAskFollowUp[];
  const followupsByHistoryId = new Map<string, AskFollowUp[]>();
  for (const row of followups) {
    const list = followupsByHistoryId.get(row.history_id) ?? [];
    list.push({
      id: row.client_id,
      question: row.question,
      answer: row.answer,
      createdAt: toMs(row.created_at),
    });
    followupsByHistoryId.set(row.history_id, list);
  }

  return {
    profile: remoteProfileToLocal(profile.data as RemoteProfile | null),
    profileUpdatedAt: toMs((profile.data as RemoteProfile | null)?.updated_at),
    preferences: preferences.data as RemotePreferences | null,
    progress: progress.data as RemoteProgress | null,
    library: remoteLibrary,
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
  await supabase.from('profiles').upsert({
    id: userId,
    display_name: profile.name,
    onboarding_reason: profile.reason,
    onboarding_experience: profile.experience,
    onboarding_needs: profile.needs,
    custom_reason: profile.customReason ?? null,
    custom_need: profile.customNeed ?? null,
    completed_at: toIso(profile.completedAt),
  });
}

async function pushPreferences(userId: string) {
  const [translation, notification, readerSettings] = await Promise.all([
    readTranslationData(),
    readNotificationPreferenceData(),
    readReaderSettingsData(),
  ]);
  await supabase.from('user_preferences').upsert({
    user_id: userId,
    bible_translation: translation,
    notification_preference: notification,
    reader_theme: readerSettings.theme,
    reader_font: readerSettings.font,
    reader_font_size: readerSettings.fontSize,
    reader_line_spacing: readerSettings.lineSpacing,
  });
}

async function pushProgress(userId: string) {
  const lastRead = await readLastReadData();
  await supabase.from('reading_progress').upsert({
    user_id: userId,
    book_id: lastRead.bookId,
    chapter: lastRead.chapter,
  });
}

async function pushLibrary(userId: string, data: LibraryData) {
  await Promise.all([
    data.highlights.length
      ? supabase.from('highlights').upsert(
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
        )
      : Promise.resolve(),
    data.notes.length
      ? supabase.from('notes').upsert(
          data.notes.map(item => ({
            client_id: item.id,
            user_id: userId,
            book_id: item.bookId,
            book_name: item.bookName,
            chapter: item.chapter,
            verse: item.verse,
            verse_text: item.verseText,
            note_text: item.noteText,
            translation: item.translation,
            saved_at: toIso(item.savedAt),
          })),
          { onConflict: 'user_id,book_id,chapter,verse,translation' },
        )
      : Promise.resolve(),
    data.reflections.length
      ? supabase.from('reflections').upsert(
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
        )
      : Promise.resolve(),
    data.insights.length
      ? supabase.from('saved_insights').upsert(
          data.insights.map(item => ({
            client_id: item.id,
            user_id: userId,
            question: item.question,
            answer: item.answer,
            passages: item.passages,
            translation: item.translation,
            saved_at: toIso(item.savedAt),
          })),
          { onConflict: 'user_id,client_id' },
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

  const { data, error } = await supabase
    .from('ask_history')
    .upsert(historyRows, { onConflict: 'user_id,client_id' })
    .select('id, client_id');
  if (error) throw error;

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
      created_at: toIso(followUp.createdAt),
    }));
  });

  if (followupRows.length) {
    const { error: followupError } = await supabase
      .from('ask_followups')
      .upsert(followupRows, { onConflict: 'user_id,client_id' });
    if (followupError) throw followupError;
  }
}

async function syncUserDataInner(userId: string, hydrateAccountState: boolean) {
  const [storedProfile, storedLibrary, storedAskHistory, remote, lastSyncedUserId] = await Promise.all([
    readOnboardingProfile(),
    readLibraryData(),
    readAskHistoryData(),
    fetchRemoteData(userId),
    AsyncStorage.getItem(LAST_SYNCED_USER_KEY),
  ]);
  const hasSyncedThisUser = lastSyncedUserId === userId;
  const switchingUsers = !!lastSyncedUserId && lastSyncedUserId !== userId;
  const shouldHydrateRemoteState = hydrateAccountState && (hasSyncedThisUser || switchingUsers);
  const localProfile = switchingUsers ? null : storedProfile;
  const localLibrary = switchingUsers ? EMPTY_LIBRARY : storedLibrary;
  const localAskHistory = switchingUsers ? [] : storedAskHistory;

  const shouldUseNewerRemoteProfile =
    shouldHydrateRemoteState &&
    localProfile &&
    remote.profile &&
    remote.profile.completedAt > localProfile.completedAt;
  const mergedProfile = switchingUsers
    ? remote.profile
    : shouldUseNewerRemoteProfile
      ? remote.profile
      : localProfile ?? remote.profile;
  const mergedLibrary = mergeLibrary(localLibrary, remote.library);
  const mergedAskHistory = mergeAskHistory(localAskHistory, remote.askHistory);

  if (mergedProfile && (!localProfile || localProfile !== mergedProfile)) {
    await saveOnboardingProfile({
      name: mergedProfile.name,
      reason: mergedProfile.reason,
      experience: mergedProfile.experience,
      needs: mergedProfile.needs,
      customReason: mergedProfile.customReason,
      customNeed: mergedProfile.customNeed,
    });
    notifyLocalData('onboardingProfile');
  } else if (switchingUsers && !mergedProfile) {
    await clearOnboardingProfile();
  }

  await Promise.all([
    writeLibraryData(mergedLibrary),
    writeAskHistoryData(mergedAskHistory),
    shouldHydrateRemoteState && isTranslation(remote.preferences?.bible_translation)
      ? writeTranslationData(remote.preferences.bible_translation)
      : Promise.resolve(),
    shouldHydrateRemoteState && (remote.preferences?.notification_preference === 'off' ||
    remote.preferences?.notification_preference === 'daily' ||
    remote.preferences?.notification_preference === 'weekly')
      ? writeNotificationPreferenceData(
          // 'weekly' is a removed legacy value — normalize it to 'daily'.
          remote.preferences.notification_preference === 'off' ? 'off' : 'daily',
        )
      : Promise.resolve(),
    shouldHydrateRemoteState && remote.preferences
      ? writeReaderSettingsData({
          theme: remote.preferences.reader_theme === 'dark' ? 'dark' : 'light',
          font:
            remote.preferences.reader_font === 'sourceSerif' ||
            remote.preferences.reader_font === 'system'
              ? remote.preferences.reader_font
              : 'newsreader',
          fontSize: remote.preferences.reader_font_size ?? 20,
          lineSpacing: remote.preferences.reader_line_spacing ?? 12,
        })
      : Promise.resolve(),
    shouldHydrateRemoteState && remote.progress
      ? writeLastReadData({ bookId: remote.progress.book_id, chapter: remote.progress.chapter })
      : Promise.resolve(),
  ]);

  await Promise.all([
    pushProfile(userId, mergedProfile),
    pushPreferences(userId),
    pushProgress(userId),
    pushLibrary(userId, mergedLibrary),
    pushAskHistory(userId, mergedAskHistory),
  ]);

  await AsyncStorage.setItem(LAST_SYNCED_USER_KEY, userId);
}

export function syncUserData(userId: string, hydrateAccountState = true): Promise<void> {
  const syncKey = `${userId}:${hydrateAccountState ? 'hydrate' : 'push'}`;
  const running = runningSyncs.get(syncKey);
  if (running) return running;

  setSyncState({ status: 'syncing' });

  const next = syncUserDataInner(userId, hydrateAccountState)
    .then(() => {
      const now = Date.now();
      setSyncState({ status: 'synced', lastSyncedAt: now });
      AsyncStorage.setItem(LAST_SYNCED_AT_KEY, String(now)).catch(() => {});
    })
    .catch(error => {
      console.warn('[sync] user data sync failed', error);
      setSyncState({ status: 'error' });
    })
    .finally(() => {
      runningSyncs.delete(syncKey);
    });

  runningSyncs.set(syncKey, next);
  return next;
}

export function scheduleUserDataSync(userId: string) {
  const existing = pendingTimers.get(userId);
  if (existing) clearTimeout(existing);
  pendingTimers.set(userId, setTimeout(() => {
    pendingTimers.delete(userId);
    syncUserData(userId, false);
  }, 600));
}

export async function clearLocalUserDataForSignOut() {
  for (const timer of pendingTimers.values()) clearTimeout(timer);
  pendingTimers.clear();
  setSyncState({ status: 'idle', lastSyncedAt: null });
  AsyncStorage.removeItem(LAST_SYNCED_AT_KEY).catch(() => {});
  await Promise.all([
    writeLibraryData(EMPTY_LIBRARY),
    writeAskHistoryData([]),
    clearReadingHistoryData(),
    writeJourneyData({ ...EMPTY_JOURNEY_STATE }),
    writeLastReadData(DEFAULT_LAST_READ),
    writeTranslationData('kjv'),
    writeReaderSettingsData(DEFAULT_READER_SETTINGS),
    writeNotificationPreferenceData('off'),
  ]);
}

// Full local wipe for permanent account deletion. Unlike sign-out (which keeps
// the onboarding profile so a returning user skips onboarding), deletion must
// leave nothing behind — including the sensitive onboarding profile (name +
// spiritual reasons/needs), the engagement streak, and the last-synced-user
// marker, so the next account on this device starts genuinely fresh.
export async function clearLocalUserDataForAccountDeletion() {
  await clearLocalUserDataForSignOut();
  await Promise.all([
    clearOnboardingProfile(),
    clearStreakData(),
    AsyncStorage.removeItem(LAST_SYNCED_USER_KEY).catch(() => {}),
  ]);
}

export async function syncLocalProfile(userId: string) {
  try {
    await pushProfile(userId, await readOnboardingProfile());
  } catch (error) {
    console.warn('[sync] profile push failed', error);
  }
}

export async function syncLocalPreferences(userId: string) {
  try {
    await pushPreferences(userId);
  } catch (error) {
    console.warn('[sync] preferences push failed', error);
  }
}

export async function syncLocalProgress(userId: string) {
  try {
    await pushProgress(userId);
  } catch (error) {
    console.warn('[sync] progress push failed', error);
  }
}

export async function deleteRemoteByClientId(
  userId: string,
  table: 'reflections' | 'saved_insights' | 'ask_history',
  clientId: string,
) {
  const { error } = await supabase.from(table).delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) console.warn('[sync] remote delete failed', error);
}

export async function deleteRemoteHighlight(
  userId: string,
  bookId: string,
  chapter: number,
  verse: number,
  translation: string,
) {
  const { error } = await supabase
    .from('highlights')
    .delete()
    .eq('user_id', userId)
    .eq('book_id', bookId)
    .eq('chapter', chapter)
    .eq('verse', verse)
    .eq('translation', translation);
  if (error) console.warn('[sync] remote highlight delete failed', error);
}

export async function deleteRemoteNote(userId: string, clientId: string) {
  const { error } = await supabase.from('notes').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) console.warn('[sync] remote note delete failed', error);
}

export async function clearRemoteAskHistory(userId: string) {
  const { error } = await supabase.from('ask_history').delete().eq('user_id', userId);
  if (error) console.warn('[sync] clear ask_history failed', error);
}

export async function clearRemoteLibrary(userId: string) {
  const tables = ['highlights', 'notes', 'reflections', 'saved_insights'] as const;
  await Promise.all(tables.map(async table => {
    const { error } = await supabase.from(table).delete().eq('user_id', userId);
    if (error) console.warn(`[sync] clear ${table} failed`, error);
  }));
}
