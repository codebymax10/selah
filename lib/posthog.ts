import PostHog from 'posthog-react-native';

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
posthog.register({
  build_profile: process.env.EXPO_PUBLIC_BUILD_PROFILE || 'development',
});
