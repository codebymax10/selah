import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readOnboardingProfile, clearOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import { subscribeLocalData } from '@/lib/localDataStore';

interface GateContextValue {
  // null while the initial onboarding-profile read is in flight.
  onboarded: boolean | null;
  guest: boolean;
  loading: boolean;
  /** Mark personalization as finished (profile is already saved by the screen). */
  completeOnboarding: () => void;
  /** Wipe the profile and send the user back through personalization. */
  restartOnboarding: () => Promise<void>;
  /** Continue into the app without an account (a Supabase anonymous session). */
  continueAsGuest: () => Promise<void>;
  /** Abandon the guest session — routes back to sign-in. */
  exitGuest: () => Promise<void>;
}

const GateContext = createContext<GateContextValue | undefined>(undefined);

export function GateProvider({ children }: { children: React.ReactNode }) {
  // Guest mode is now a real Supabase *anonymous* session, derived from auth —
  // not a separate local flag. That keeps the AI proxy and per-user sync working
  // unchanged for guests, and lets "create a free account" link in place (so the
  // guest's journey and library carry over).
  const { isGuest } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  // Hydrate from storage and stay in sync when profile sync/onboarding changes it.
  useEffect(() => {
    let mounted = true;
    const refresh = () =>
      readOnboardingProfile().then(profile => {
        if (mounted) setOnboarded(!!profile?.completed);
      });
    refresh();
    const unsubscribe = subscribeLocalData('onboardingProfile', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const completeOnboarding = useCallback(() => setOnboarded(true), []);

  const restartOnboarding = useCallback(async () => {
    await clearOnboardingProfile();
    setOnboarded(false);
  }, []);

  // Start an anonymous session so the gate lets them into the tabs. No-op if a
  // session already exists, so we never strand a second orphaned anon user.
  const continueAsGuest = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return;
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }, []);

  // Signing out an anonymous user discards it; the gate then routes to sign-in.
  const exitGuest = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<GateContextValue>(
    () => ({
      onboarded,
      guest: isGuest,
      loading: onboarded === null,
      completeOnboarding,
      restartOnboarding,
      continueAsGuest,
      exitGuest,
    }),
    [onboarded, isGuest, completeOnboarding, restartOnboarding, continueAsGuest, exitGuest],
  );

  return <GateContext.Provider value={value}>{children}</GateContext.Provider>;
}

export function useGate(): GateContextValue {
  const ctx = useContext(GateContext);
  if (!ctx) throw new Error('useGate must be used within a GateProvider');
  return ctx;
}
