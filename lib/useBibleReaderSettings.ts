import { Platform, Settings } from 'react-native';
import { useCallback, useState } from 'react';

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

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function normalizeSettings(raw: unknown): BibleReaderSettings {
  const parsed = typeof raw === 'object' && raw !== null ? raw as Partial<BibleReaderSettings> : {};
  const theme = parsed.theme === 'dark' ? 'dark' : 'light';
  const font = parsed.font === 'sourceSerif' || parsed.font === 'system' ? parsed.font : 'newsreader';

  return {
    theme,
    font,
    fontSize: clamp(parsed.fontSize, 16, 28, DEFAULT_BIBLE_READER_SETTINGS.fontSize),
    lineSpacing: clamp(parsed.lineSpacing, 8, 18, DEFAULT_BIBLE_READER_SETTINGS.lineSpacing),
  };
}

function readSettings(): BibleReaderSettings {
  if (Platform.OS !== 'ios') return DEFAULT_BIBLE_READER_SETTINGS;

  try {
    return normalizeSettings(Settings.get(STORAGE_KEY));
  } catch {
    return DEFAULT_BIBLE_READER_SETTINGS;
  }
}

function persistSettings(next: BibleReaderSettings) {
  if (Platform.OS === 'ios') Settings.set({ [STORAGE_KEY]: next });
}

export function useBibleReaderSettings(): [
  BibleReaderSettings,
  (updates: Partial<BibleReaderSettings>) => void,
  () => void,
] {
  const [settings, setSettingsState] = useState<BibleReaderSettings>(readSettings);

  const updateSettings = useCallback((updates: Partial<BibleReaderSettings>) => {
    setSettingsState(current => {
      const next = normalizeSettings({ ...current, ...updates });
      persistSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    persistSettings(DEFAULT_BIBLE_READER_SETTINGS);
    setSettingsState(DEFAULT_BIBLE_READER_SETTINGS);
  }, []);

  return [settings, updateSettings, resetSettings];
}
