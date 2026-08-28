import { useCallback, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readReaderSettingsData } from '@/lib/localDataStore';

// App-wide appearance preference. Device-local on purpose (NOT scope-keyed in
// localDataStore, NOT synced): how bright a screen should be is a property of
// the device in the reader's hand, not of the account — a phone used at night
// and an iPad on a desk want different answers.
export type AppearancePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'selah.appearance.v1';

let snapshot: AppearancePreference = 'system';
const listeners = new Set<() => void>();

// Everything before the tabs — the launch screen, onboarding, sign-in — always
// renders light, whatever the device or the saved preference says: dark mode is
// something a reader picks from inside the app (Account tab), so it only takes
// effect once they reach the tabs. Starts locked so a first launch is light from
// the JS launch screen onward (the native splash before it follows the phone —
// iOS gives no runtime control over it); initAppearance lifts the lock at boot
// for a reader with a stored choice, and the route gate lifts it on entering
// the tabs.
let lightLocked = true;

function apply(pref: AppearancePreference) {
  if (lightLocked) {
    Appearance.setColorScheme('light');
    return;
  }
  Appearance.setColorScheme(pref === 'system' ? null : pref);
}

export function setAppearanceLightLock(locked: boolean): void {
  if (lightLocked === locked) return;
  lightLocked = locked;
  apply(snapshot);
}

function normalize(raw: unknown): AppearancePreference | null {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : null;
}

/**
 * Called once at app-module load. The first frame is light (locked, matching the
 * native splash); the stored preference is read now and takes effect once the
 * route gate lifts the lock on entering the tabs.
 */
export function initAppearance(): void {
  apply(snapshot); // light-locked first frame
  AsyncStorage.getItem(STORAGE_KEY)
    .then(raw => {
      const pref = normalize(raw);
      if (pref) {
        snapshot = pref;
        // An explicit light/dark choice can only have been made from inside
        // the app (Account tab, or the old reader theme), so this reader is
        // past onboarding: lift the lock now so the loading screen already
        // wears their theme. 'system' is also written by the reader-theme
        // migration on fresh installs, so it proves nothing — stay locked
        // until the route gate decides.
        if (pref !== 'system') lightLocked = false;
        apply(pref);
        listeners.forEach(l => l());
      }
    })
    .catch(() => {});
}

/**
 * One-time hand-off from the retired Bible-reader Theme toggle: a reader who
 * had chosen the dark reading theme meant "I read in the dark" — seed the
 * app-wide preference from it. Runs from primeLocalDataSnapshots, after the
 * storage scope is final, so it sees the signed-in user's real setting.
 */
export async function migrateReaderThemeToAppearance(): Promise<void> {
  try {
    const stored = normalize(await AsyncStorage.getItem(STORAGE_KEY));
    if (stored) return;
    const reader = await readReaderSettingsData();
    if (reader.theme === 'dark') {
      await setAppearancePreferenceValue('dark');
    } else {
      // Mark the migration as done so a later reader-theme write can't flip it.
      await AsyncStorage.setItem(STORAGE_KEY, 'system');
    }
  } catch {}
}

async function setAppearancePreferenceValue(pref: AppearancePreference): Promise<void> {
  snapshot = pref;
  apply(pref);
  listeners.forEach(l => l());
  await AsyncStorage.setItem(STORAGE_KEY, pref).catch(() => {});
}

export function useAppearancePreference(): [
  AppearancePreference,
  (pref: AppearancePreference) => void,
] {
  const [pref, setPrefState] = useState<AppearancePreference>(snapshot);

  useEffect(() => {
    const listener = () => setPrefState(snapshot);
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const setPref = useCallback((next: AppearancePreference) => {
    setPrefState(next);
    void setAppearancePreferenceValue(next);
  }, []);

  return [pref, setPref];
}
