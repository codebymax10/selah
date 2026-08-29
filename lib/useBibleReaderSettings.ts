import { useCallback, useEffect, useState } from 'react';
import {
  normalizeReaderSettings,
  readReaderSettingsData,
  subscribeLocalData,
  writeReaderSettingsData,
} from '@/lib/localDataStore';
import { syncLocalPreferences } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';

export type BibleReaderTheme = 'light' | 'dark';
export type BibleReaderFont = 'newsreader' | 'sourceSerif' | 'system';
// 'verses' = every verse starts on its own line (the classic study layout);
// 'paragraph' = verses flow together like prose, YouVersion-style.
export type BibleReaderLayout = 'verses' | 'paragraph';

export type BibleReaderSettings = {
  theme: BibleReaderTheme;
  font: BibleReaderFont;
  fontSize: number;
  lineSpacing: number;
  layout: BibleReaderLayout;
};

export const DEFAULT_BIBLE_READER_SETTINGS: BibleReaderSettings = {
  theme: 'light',
  font: 'newsreader',
  fontSize: 20,
  lineSpacing: 12,
  layout: 'verses',
};

// Synchronous snapshot of the persisted settings, primed by the local-data
// scope gate. Without it a reader with customized typography or the
// dark theme first sees the chapter paint with the defaults, then restyle a
// tick later when AsyncStorage resolves — a visible flash on the Bible tab's
// first open.
let snapshot: BibleReaderSettings | null = null;

export async function primeReaderSettingsSnapshot(): Promise<void> {
  snapshot = await readReaderSettingsData();
}

export function useBibleReaderSettings(): [
  BibleReaderSettings,
  (updates: Partial<BibleReaderSettings>) => void,
  () => void,
] {
  const { user, isSignedIn } = useAuth();
  const [settings, setSettingsState] = useState<BibleReaderSettings>(
    () => snapshot ?? DEFAULT_BIBLE_READER_SETTINGS,
  );

  const updateSettings = useCallback((updates: Partial<BibleReaderSettings>) => {
    setSettingsState(current => {
      const next = normalizeReaderSettings({ ...current, ...updates });
      snapshot = next;
      writeReaderSettingsData(next, false).catch(() => {});
      if (user && isSignedIn) syncLocalPreferences(user.id);
      return next;
    });
  }, [user, isSignedIn]);

  const resetSettings = useCallback(() => {
    snapshot = DEFAULT_BIBLE_READER_SETTINGS;
    writeReaderSettingsData(DEFAULT_BIBLE_READER_SETTINGS, false).catch(() => {});
    setSettingsState(DEFAULT_BIBLE_READER_SETTINGS);
    if (user && isSignedIn) syncLocalPreferences(user.id);
  }, [user, isSignedIn]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readReaderSettingsData();
      snapshot = next;
      if (mounted) setSettingsState(next);
    };
    refresh();
    const unsubscribe = subscribeLocalData('readerSettings', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return [settings, updateSettings, resetSettings];
}
