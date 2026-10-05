import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import { createExitAwareAuthFetch, createLocalAuthStorage, exitLocalSession } from '@/lib/localSessionExit';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
// Match the SDK's existing default key so current installations stay signed in.
const authStorageKey = `sb-${supabaseUrl ? new URL(supabaseUrl).hostname.split('.')[0] : 'selah'}-auth-token`;
const authStorage = createLocalAuthStorage(AsyncStorage);
// RN's Android HTTP client has no read timeout: on a captive portal or a dead
// socket a REST/auth call can hang for minutes, and launch (scope sync), sign-
// out and account switches all await one. Bound them; the sync paths already
// treat a failed request as "offline, keep local". Edge functions (AI, chapter
// proxy) carry their own longer deadlines and are left alone.
const DATA_REQUEST_TIMEOUT_MS = 20_000;
function fetchWithDeadline(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.includes('/functions/v1/')) return globalThis.fetch(input, init);
  const controller = new AbortController();
  // Keep honouring the caller's own cancel (the token-refresh exit path).
  const callerSignal = init?.signal;
  if (callerSignal?.aborted) controller.abort();
  else callerSignal?.addEventListener('abort', () => controller.abort());
  const timer = setTimeout(() => controller.abort(), DATA_REQUEST_TIMEOUT_MS);
  return globalThis.fetch(input, { ...init, signal: controller.signal })
    .finally(() => clearTimeout(timer));
}
const authFetch = createExitAwareAuthFetch(fetchWithDeadline);

if (!supabaseUrl || !supabaseAnonKey) {
  // Fail loud in dev — a missing key silently breaks every auth call otherwise.
  console.warn(
    '[supabase] Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. ' +
      'Add them to .env and restart the bundler.'
  );
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '', {
  global: { fetch: authFetch.fetch },
  auth: {
    storage: authStorage,
    storageKey: authStorageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

export const signOutLocally = () => exitLocalSession(supabase.auth, authStorage, authStorageKey, authFetch.cancelPendingRefreshes);

// Supabase auto-refresh should only run while the app is foregrounded.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
