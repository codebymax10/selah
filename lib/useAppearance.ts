import { Appearance, Platform, Settings } from 'react-native';
import { useState, useCallback } from 'react';

export type AppearanceMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'app_appearance';

export function readPersistedMode(): AppearanceMode {
  if (Platform.OS === 'ios') {
    const val = Settings.get(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  }
  return 'system';
}

export function applyAppearanceMode(mode: AppearanceMode) {
  if (typeof Appearance.setColorScheme === 'function') {
    Appearance.setColorScheme(mode === 'system' ? null : mode);
  }
}

export function useAppearance(): [AppearanceMode, (m: AppearanceMode) => void] {
  const [mode, setModeState] = useState<AppearanceMode>(readPersistedMode);

  const setMode = useCallback((m: AppearanceMode) => {
    if (Platform.OS === 'ios') Settings.set({ [STORAGE_KEY]: m });
    applyAppearanceMode(m);
    setModeState(m);
  }, []);

  return [mode, setMode];
}
