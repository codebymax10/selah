import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { createScopedCollectionStore } from '@/lib/scopedCollectionStore';
import {
  DEFAULT_READER_SETTINGS,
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

export const DEFAULT_BIBLE_READER_SETTINGS = DEFAULT_READER_SETTINGS;

// All mounted readers use the same synchronous snapshot. The scoped store also
// orders writes and rejects hydration reads overtaken by a settings change.
const store = createScopedCollectionStore(
  DEFAULT_BIBLE_READER_SETTINGS,
  readReaderSettingsData,
  writeReaderSettingsData,
);

export const primeReaderSettingsSnapshot = store.refresh;

export function useBibleReaderSettings(): [
  BibleReaderSettings,
  (updates: Partial<BibleReaderSettings>) => void,
  () => void,
] {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const settings = useSyncExternalStore(store.subscribe, store.getSnapshot);

  const updateSettings = useCallback((updates: Partial<BibleReaderSettings>) => {
    if (!isCurrent()) return;
    store.mutate(current => normalizeReaderSettings({ ...current, ...updates }));
    if (user && isSignedIn) syncLocalPreferences(user.id);
  }, [isCurrent, user, isSignedIn]);

  const resetSettings = useCallback(() => {
    if (!isCurrent()) return;
    store.mutate(() => DEFAULT_BIBLE_READER_SETTINGS);
    if (user && isSignedIn) syncLocalPreferences(user.id);
  }, [isCurrent, user, isSignedIn]);

  useEffect(() => {
    void store.refresh();
    return subscribeLocalData('readerSettings', store.refresh);
  }, [isCurrent]);

  return [settings, updateSettings, resetSettings];
}
