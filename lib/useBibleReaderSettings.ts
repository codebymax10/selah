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

export type BibleReaderSettings = {
  theme: BibleReaderTheme;
  font: BibleReaderFont;
  fontSize: number;
  lineSpacing: number;
};

const STORAGE_KEY = 'bible_reader_settings_v1';

export const DEFAULT_BIBLE_READER_SETTINGS: BibleReaderSettings = {
  theme: 'light',
  font: 'newsreader',
  fontSize: 20,
  lineSpacing: 12,
};

export function useBibleReaderSettings(): [
  BibleReaderSettings,
  (updates: Partial<BibleReaderSettings>) => void,
  () => void,
] {
  const { user } = useAuth();
  const [settings, setSettingsState] = useState<BibleReaderSettings>(DEFAULT_BIBLE_READER_SETTINGS);

  const updateSettings = useCallback((updates: Partial<BibleReaderSettings>) => {
    setSettingsState(current => {
      const next = normalizeReaderSettings({ ...current, ...updates });
      writeReaderSettingsData(next, false).catch(() => {});
      if (user) syncLocalPreferences(user.id);
      return next;
    });
  }, [user]);

  const resetSettings = useCallback(() => {
    writeReaderSettingsData(DEFAULT_BIBLE_READER_SETTINGS, false).catch(() => {});
    setSettingsState(DEFAULT_BIBLE_READER_SETTINGS);
    if (user) syncLocalPreferences(user.id);
  }, [user]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readReaderSettingsData();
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
