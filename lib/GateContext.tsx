import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as Sentry from '@sentry/react-native';
import { useAuth } from '@/lib/AuthContext';
import { supabase, signOutLocally } from '@/lib/supabase';
import { subscribeLocalData } from '@/lib/localDataStore';
import { readOnboardingCompleted } from '@/lib/localDataScope';
import { hasPermanentAccount } from '@/lib/localDataScopeCore';
import { useFirstReading } from '@/lib/firstReading';

interface GateContextValue {
  // null while the initial onboarding-profile read is in flight.
  onboarded: boolean | null;
  guest: boolean;
  loading: boolean;
  firstReadingPending: boolean;
  /** Mark personalization as finished (profile is already saved by the screen). */
  completeOnboarding: () => void;
  /** Continue into the app without an account (a Supabase anonymous session). */
  continueAsGuest: () => Promise<void>;
  /** Abandon the guest session — routes back to sign-in. */
  exitGuest: () => Promise<void>;
  /** Permanently remove the anonymous identity and all local guest data. */
  deleteGuestData: () => Promise<void>;
}

const OFFLINE_MESSAGE = 'Couldn’t reach the server. Check your connection and try again.';

const GateContext = createContext<GateContextValue | undefined>(undefined);

export function GateProvider({ children }: { children: React.ReactNode }) {
  // Guest mode uses a Supabase anonymous session only for authentication and
  // server-side AI quotas. Personal app data stays local until account upgrade.
  const { isGuest, user } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const { firstReading, loading: readingLoading } = useFirstReading();
  const firstReadingPending = firstReading?.phase === 'pending';

  // Hydrate from storage and stay in sync when profile sync/onboarding changes it.
  useEffect(() => {
    let mounted = true;
    const refresh = () =>
      // Guests included in `user` since boot minting: only a permanent account
      // may complete a profile staged for a provider sign-in.
      readOnboardingCompleted(hasPermanentAccount(user))
        .then(completed => {
          if (mounted) setOnboarded(completed);
        })
        .catch(error => {
          // `onboarded` staying null keeps the whole app on the loading gate, so
          // a storage failure here must resolve to SOMETHING. Onboarding is the
          // recoverable wrong answer: it renders, and a later successful read
          // (via the subscription) corrects the route.
          Sentry.captureException(error);
          if (mounted) setOnboarded(false);
        });
    refresh();
    const unsubscribe = subscribeLocalData('onboardingProfile', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [user]);

  const completeOnboarding = useCallback(() => setOnboarded(true), []);

  // Start an anonymous session so the gate lets them into the tabs. No-op if a
  // session already exists, so we never strand a second orphaned anon user.
  const continueAsGuest = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return;
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }, []);

  // Signing out an anonymous user discards it; the gate then routes to sign-in.
  // The shared helper clears credentials even when revocation is offline.
  const exitGuest = useCallback(async () => {
    await signOutLocally();
  }, []);

  const deleteGuestData = useCallback(async () => {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    // Offline, getUser fails too — say so instead of "no guest session".
    if (userError?.name === 'AuthRetryableFetchError') throw new Error(OFFLINE_MESSAGE);
    if (userError || userData.user?.is_anonymous !== true) {
      throw new Error('No active guest session was found.');
    }

    const { error } = await supabase.functions.invoke('delete-account');
    if (error) throw error.name === 'FunctionsFetchError' ? new Error(OFFLINE_MESSAGE) : error;

    // Clear sensitive device-local data before the auth event moves the routing
    // gate away from Account.
    const { clearLocalUserDataForAccountDeletion } = await import('@/lib/userDataSync');
    await clearLocalUserDataForAccountDeletion(userData.user.id);
    await signOutLocally();
  }, []);

  const value = useMemo<GateContextValue>(
    () => ({
      onboarded,
      guest: isGuest,
      loading: onboarded === null || readingLoading,
      firstReadingPending,
      completeOnboarding,
      continueAsGuest,
      exitGuest,
      deleteGuestData,
    }),
    [
      onboarded,
      isGuest,
      readingLoading,
      firstReadingPending,
      completeOnboarding,
      continueAsGuest,
      exitGuest,
      deleteGuestData,
    ],
  );

  return <GateContext.Provider value={value}>{children}</GateContext.Provider>;
}

export function useGate(): GateContextValue {
  const ctx = useContext(GateContext);
  if (!ctx) throw new Error('useGate must be used within a GateProvider');
  return ctx;
}
