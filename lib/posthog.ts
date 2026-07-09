import PostHog from 'posthog-react-native';

// expo-updates throws at import time when the running binary predates the
// native module (built before expo-updates was installed). This file loads on
// boot via the root layout, so guard it — analytics stamping must never be
// able to blank the app.
let otaUpdateId = 'embedded';
let otaRuntimeVersion = 'unknown';
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Updates = require('expo-updates') as typeof import('expo-updates');
  otaUpdateId = Updates.updateId ?? 'embedded';
  otaRuntimeVersion = Updates.runtimeVersion ?? 'unknown';
} catch {
  // Binary without the module — keep the defaults.
}

const apiKey = process.env.EXPO_PUBLIC_POSTHOG_TOKEN;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';
const isConfigured = !!apiKey && apiKey !== 'phc_your_project_token_here';

// Dev/simulator sessions never reach PostHog — funnels stay clean. Set
// EXPO_PUBLIC_POSTHOG_DEBUG=1 to send from a dev build when verifying events.
const devCaptureEnabled = process.env.EXPO_PUBLIC_POSTHOG_DEBUG === '1';
const disabled = !isConfigured || (__DEV__ && !devCaptureEnabled);

if (!isConfigured && __DEV__) {
  console.warn('PostHog: EXPO_PUBLIC_POSTHOG_TOKEN is not set. Analytics disabled.');
}

export const posthog = new PostHog(apiKey || 'placeholder_key', {
  host,
  disabled,
  captureAppLifecycleEvents: true,
  // Lifecycle capture is kept for Application Installed/Opened (install and
  // launch funnels); the foreground/background chatter it also emits would
  // drown the activity feed, so drop those two on-device.
  before_send: event =>
    event && (event.event === 'Application Became Active' || event.event === 'Application Backgrounded')
      ? null
      : event,
  flushAt: 20,
  flushInterval: 10000,
  maxBatchSize: 100,
  maxQueueSize: 1000,
  preloadFeatureFlags: false,
  requestTimeout: 10000,
  fetchRetryCount: 3,
  fetchRetryDelay: 3000,
});

// Every event carries the EAS build profile ("production" / "preview", or
// "development" for local builds) so tester sessions can be filtered out of
// dashboards with a single `build_profile = production` condition.
//
// With EAS Update, the binary version alone no longer identifies the code a
// user runs, so events also carry the OTA update id ("embedded" = the bundle
// the binary shipped with) and runtime version — when a metric moves, these
// say which update it correlates with.
// Exported because posthog.reset() wipes registered super properties along
// with the identity — resetAnalytics() re-runs this so post-sign-out events
// keep their build/OTA stamps.
export function registerSuperProperties(): void {
  posthog.register({
    build_profile: process.env.EXPO_PUBLIC_BUILD_PROFILE || 'development',
    ota_update_id: otaUpdateId,
    runtime_version: otaRuntimeVersion,
  });
}

registerSuperProperties();
