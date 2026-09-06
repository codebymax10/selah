import { useCallback, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readReaderSettingsData } from '@/lib/localDataStore';
import { resolveLaunchScheme, type LaunchScheme } from '@/lib/launchScheme';

// App-wide appearance preference. Device-local on purpose (NOT scope-keyed in
// localDataStore, NOT synced): how bright a screen should be is a property of
// the device in the reader's hand, not of the account — a phone used at night
// and an iPad on a desk want different answers. Defaults to LIGHT regardless
// of the phone's setting; 'system' is only ever an explicit pick (Sep 2026).
export type AppearancePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'selah.appearance.v1';
// Where the last launch ended: '1' while the light lock is lifted (the reader
// is in the tabs), '0' once it re-engages (sign-out / delete account), absent
// on an install that predates the flag. Lets the next cold launch know whether
// it will land in the tabs, so the launch cover wears the right theme from its
// first frame instead of guessing and flipping. It is deliberately '0' rather
// than removed on re-lock: a stored Dark choice survives sign-out, and without
// the '0' the next launch would paint a dark "S" and snap to the cream sign-in.
const UNLOCKED_KEY = 'selah.appearance.unlocked.v1';
// '1' once the reader has picked an appearance themselves (Account tab). The
// app defaults to LIGHT whatever the phone is set to — dark is opt-in — but the
// Aug 2026 reader-theme migration stamped 'system' on every device as its
// "done" marker, so a stored 'system' without this flag is that default, not
// a choice, and is re-read as light.
const CHOSEN_KEY = 'selah.appearance.chosen.v1';

let snapshot: AppearancePreference = 'light';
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

// The phone's own scheme, read once at boot BEFORE the first override is
// applied — the only moment RN can still see it (`Appearance.getColorScheme()`
// reports the override from then on, and on iOS not even that until the
// trait-change notification lands a frame or two after `setColorScheme`).
// Only the launch cover needs the real system scheme this early.
let systemSchemeAtBoot: LaunchScheme = 'light';

// Nothing touches the window until the stored preference has been read.
// Forcing the light lock onto the window at boot (`setColorScheme('light')`
// → `overrideUserInterfaceStyle`) recoloured the native OS splash — whose
// background is a dynamic colour living in that same window — to cream on a
// dark phone for the length of the storage read, then dark again once the
// lock lifted: a one-frame white flash before the app's own first frame. So
// the window keeps following the phone (= the OS splash's own theme) until
// we know where this launch lands; everything under the OS splash and the
// launch cover is invisible in the meantime.
let resolved = false;
// The route gate's verdict beats the stored flag: once it has decided, the
// (possibly slower) boot read must not flip the lock back.
let gateDecided = false;

function apply(pref: AppearancePreference) {
  if (!resolved) return;
  if (lightLocked) {
    Appearance.setColorScheme('light');
    return;
  }
  Appearance.setColorScheme(pref === 'system' ? null : pref);
}

export function setAppearanceLightLock(locked: boolean): void {
  gateDecided = true;
  if (lightLocked === locked) return;
  lightLocked = locked;
  apply(snapshot);
  listeners.forEach(l => l());
  AsyncStorage.setItem(UNLOCKED_KEY, locked ? '0' : '1').catch(() => {});
}

// What the UIKit window override should be right now: an explicit scheme
// while the app is forcing one (light-locked, or a Light/Dark choice), or
// 'unspecified' so the window follows the phone for 'system'. This — not the
// resolved scheme — is what native code must write to
// `overrideUserInterfaceStyle`; writing the resolved scheme there pins the
// window and "Match system" can never follow the phone again.
export type WindowStyle = 'light' | 'dark' | 'unspecified';

export function getWindowStyle(): WindowStyle {
  if (!resolved) return 'unspecified';
  if (lightLocked) return 'light';
  return snapshot === 'system' ? 'unspecified' : snapshot;
}

export function useWindowStyle(): WindowStyle {
  const [style, setStyle] = useState<WindowStyle>(getWindowStyle);
  useEffect(() => {
    const listener = () => setStyle(getWindowStyle());
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return style;
}

function normalize(raw: unknown): AppearancePreference | null {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : null;
}

let readyPromise: Promise<void> = Promise.resolve();

/**
 * Called once at app-module load. The stored preference is read now and, for
 * a reader known to be past onboarding, takes effect as soon as it lands so
 * the launch cover already wears their theme; otherwise the light lock is
 * applied then and the route gate lifts it on entering the tabs. Until the
 * read lands the window is left alone (see `resolved`).
 */
export function initAppearance(): void {
  systemSchemeAtBoot = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
  readyPromise = AsyncStorage.multiGet([STORAGE_KEY, UNLOCKED_KEY, CHOSEN_KEY])
    .then(([[, raw], [, unlocked], [, chosen]]) => {
      let pref = normalize(raw);
      if (pref === 'system' && chosen !== '1') {
        // The migration's marker, not a choice: the default is light.
        pref = 'light';
        AsyncStorage.setItem(STORAGE_KEY, 'light').catch(() => {});
      }
      if (pref) snapshot = pref;
      if (gateDecided) return;
      // Lift the lock now only when this launch will land in the tabs: the last
      // one ended there ('1'). '0' means the reader signed out — the next stop
      // is sign-in, which is always light whatever they chose. Absent means an
      // install from before the flag: fall back to "an explicit Light/Dark
      // choice was made inside the app, so this reader is past onboarding" —
      // wrong once for a pre-flag reader who signed out (the gate re-locks and
      // writes '0', so it self-corrects on the next launch). Otherwise stay
      // locked until the route gate decides.
      const landsInTabs =
        unlocked === '1' || (unlocked === null && pref !== null && pref !== 'system');
      if (landsInTabs) lightLocked = false;
    })
    .catch(() => {})
    .then(() => {
      // Read or not, the window now takes the app's decision (light lock, or
      // the preference) — the first and only boot-time write to it.
      resolved = true;
      apply(snapshot);
      listeners.forEach(l => l());
    });
}

/**
 * The theme the launch cover must wear right now. Derived from the lock, the
 * stored preference and the boot-time system scheme — never from
 * `Appearance.getColorScheme()`, which lags the override it just applied.
 */
export function getLaunchScheme(): LaunchScheme {
  return resolveLaunchScheme(lightLocked, snapshot, systemSchemeAtBoot);
}

/** Resolves once the stored preference has been applied (or failed to read). */
export function whenAppearanceReady(): Promise<void> {
  return readyPromise;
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
      await AsyncStorage.setItem(STORAGE_KEY, 'light');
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
    // A deliberate pick — 'system' from here on means "follow the phone".
    AsyncStorage.setItem(CHOSEN_KEY, '1').catch(() => {});
  }, []);

  return [pref, setPref];
}
