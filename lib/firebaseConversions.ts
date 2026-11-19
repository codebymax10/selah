import { Platform } from 'react-native';

// Firebase Analytics has ONE job: tell the Google Ads Android App campaign which
// installs reached Home, so it optimizes for readers instead of the cheapest
// taps. PostHog stays the product-analytics source of truth (lib/analytics.ts);
// nothing else goes to Firebase. Same privacy rule: an event name, no params.
//
// Android only — the native module is not linked on iOS (package.json
// expo.autolinking.ios.exclude),
// so it is required lazily here and never imported at module scope.

export type ConversionEvent = 'onboarding_completed';

export function logConversion(name: ConversionEvent): void {
  // Dev builds stay out of the ads data unless testing it on purpose
  // (EXPO_PUBLIC_FIREBASE_DEBUG=1, paired with Firebase DebugView).
  if (Platform.OS !== 'android' || (__DEV__ && process.env.EXPO_PUBLIC_FIREBASE_DEBUG !== '1')) return;
  try {
    const { getAnalytics, logEvent } = require('@react-native-firebase/analytics') as typeof import('@react-native-firebase/analytics');
    Promise.resolve(logEvent(getAnalytics(), name)).catch(() => {});
  } catch {
    // Missing native module (e.g. a build made before Firebase was added) — never
    // let ad attribution break onboarding.
  }
}
