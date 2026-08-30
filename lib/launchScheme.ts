// The theme the cold-launch cover (components/LaunchCover.tsx) must wear.
//
// Pure so it can be unit-tested without React Native. Kept apart from
// lib/useAppearance.ts on purpose: the cover must NOT ask
// `Appearance.getColorScheme()` for this. On iOS `Appearance.setColorScheme()`
// only flips the window's override style; RN's cached scheme is refreshed by
// the trait-change notification a frame or two LATER (RCTAppearance.mm), so a
// read straight after the light lock lifts still returns 'light'. The cover
// freezes whatever it reads first — that stale 'light' was the cream "S" that
// flashed between the dark OS splash and the dark Home on a dark phone.
export type LaunchScheme = 'light' | 'dark';
export type AppearancePreference = 'light' | 'dark' | 'system';

export function resolveLaunchScheme(
  lightLocked: boolean,
  pref: AppearancePreference,
  // The phone's own scheme, captured at boot BEFORE any override is applied
  // (afterwards the override is all RN can see).
  systemScheme: LaunchScheme,
): LaunchScheme {
  if (lightLocked) return 'light';
  return pref === 'system' ? systemScheme : pref;
}
