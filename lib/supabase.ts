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
const authFetch = createExitAwareAuthFetch((input, init) => globalThis.fetch(input, init));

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
