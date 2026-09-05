import AsyncStorage from '@react-native-async-storage/async-storage';
import { flushLocalDataWrites } from '@/lib/localDataWrites';
import {
  readAskHistoryData,
  readJourneyData,
  readLastReadData,
  readLibraryData,
  readNotificationPreferenceData,
  readNotificationRhythmData,
  readReadingHistoryData,
  readReaderSettingsData,
  readTranslationData,
} from '@/lib/localDataStore';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';
import {
  clearLocalDataScope,
  scopedUserStorageKey,
} from '@/lib/localDataScope';
import type { JourneyState } from '@/lib/journey/types';
import type { ReadingHistoryItem } from '@/lib/useReadingHistory';

export type AccountUpgradeSnapshot = {
  version: 1;
  capturedAt: number;
  profile: OnboardingProfile | null;
  preferences: {
    translation: Awaited<ReturnType<typeof readTranslationData>>;
    notification: Awaited<ReturnType<typeof readNotificationPreferenceData>>;
    readerSettings: Awaited<ReturnType<typeof readReaderSettingsData>>;
  };
  progress: Awaited<ReturnType<typeof readLastReadData>>;
  library: Awaited<ReturnType<typeof readLibraryData>>;
  askHistory: Awaited<ReturnType<typeof readAskHistoryData>>;
  readingHistory: Awaited<ReturnType<typeof readReadingHistoryData>>;
  notificationRhythm: Awaited<ReturnType<typeof readNotificationRhythmData>>;
  journey: Awaited<ReturnType<typeof readJourneyData>>;
};

/**
 * Captures one immutable copy of the guest's device-local data before OAuth can
 * replace the active Supabase session. Existing-account migration sends this
 * snapshot directly to the backend; guest data never needs to be staged in the
 * guest's cloud rows.
 */
export async function captureAccountUpgradeSnapshot(): Promise<AccountUpgradeSnapshot> {
  await flushLocalDataWrites();
  const [
    profile,
    translation,
    notification,
    readerSettings,
    progress,
    library,
    askHistory,
    readingHistory,
    notificationRhythm,
    journey,
  ] = await Promise.all([
    // Loaded lazily to keep AuthContext -> accountUpgradeData from forming a
    // startup require cycle back through useOnboardingProfile -> AuthContext.
    // Besides the initialization risk, React Native surfaces that warning as a
    // visible debug banner immediately after Home appears.
    import('@/lib/useOnboardingProfile').then(({ readOnboardingProfile }) =>
      readOnboardingProfile()),
    readTranslationData(),
    readNotificationPreferenceData(),
    readReaderSettingsData(),
    readLastReadData(),
    readLibraryData(),
    readAskHistoryData(),
    readReadingHistoryData(),
    readNotificationRhythmData(),
    readJourneyData(),
  ]);

  return {
    version: 1,
    capturedAt: Date.now(),
    profile,
    preferences: { translation, notification, readerSettings },
    progress,
    library,
    askHistory,
    readingHistory,
    notificationRhythm,
    journey,
  };
}

function parseArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [];
  }
}

function mergeReadingHistory(
  existing: ReadingHistoryItem[],
  guest: ReadingHistoryItem[],
): ReadingHistoryItem[] {
  const byPassage = new Map<string, ReadingHistoryItem>();
  for (const item of [...existing, ...guest]) {
    if (
      !item ||
      typeof item.bookId !== 'string' ||
      typeof item.chapter !== 'number' ||
      typeof item.visitedAt !== 'number'
    ) {
      continue;
    }
    const key = `${item.bookId}:${item.chapter}`;
    const current = byPassage.get(key);
    if (!current || item.visitedAt > current.visitedAt) byPassage.set(key, item);
  }
  return [...byPassage.values()]
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, 50);
}

/**
 * Transfers data that intentionally has no server table, writes the server's
 * resolved journey into the target namespace, then removes the obsolete guest
 * namespace. Cloud-backed profile/library data is hydrated by LocalDataScopeGate
 * after AuthContext publishes the permanent account.
 */
export async function finalizeExistingAccountLocalMerge(args: {
  guestUserId: string;
  targetUserId: string;
  snapshot: AccountUpgradeSnapshot;
  mergedJourney?: JourneyState;
}): Promise<void> {
  const { guestUserId, targetUserId, snapshot, mergedJourney } = args;
  const readingHistoryKey = scopedUserStorageKey('bible_reading_history_v1', targetUserId);
  const rhythmKey = scopedUserStorageKey('selah_notification_rhythm', targetUserId);
  const streakKey = scopedUserStorageKey('selah_active_days_v1', targetUserId);
  const journeyKey = scopedUserStorageKey('selah_journey_v1', targetUserId);

  const [targetReadingRaw, targetRhythmRaw, targetStreakRaw, guestStreakRaw] =
    await Promise.all([
      AsyncStorage.getItem(readingHistoryKey),
      AsyncStorage.getItem(rhythmKey),
      AsyncStorage.getItem(streakKey),
      AsyncStorage.getItem(scopedUserStorageKey('selah_active_days_v1', guestUserId)),
    ]);

  const writes: [string, string][] = [
    [
      readingHistoryKey,
      JSON.stringify(
        mergeReadingHistory(
          parseArray<ReadingHistoryItem>(targetReadingRaw),
          snapshot.readingHistory,
        ),
      ),
    ],
  ];

  if (targetRhythmRaw === null) {
    writes.push([rhythmKey, JSON.stringify(snapshot.notificationRhythm)]);
  }

  const mergedStreak = [...new Set([
    ...parseArray<string>(targetStreakRaw),
    ...parseArray<string>(guestStreakRaw),
  ])].sort().slice(-400);
  if (mergedStreak.length) writes.push([streakKey, JSON.stringify(mergedStreak)]);
  if (mergedJourney) writes.push([journeyKey, JSON.stringify(mergedJourney)]);

  await AsyncStorage.multiSet(writes);
  await clearLocalDataScope(guestUserId);
}
