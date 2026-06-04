import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOnboardingProfile, clearOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useAuth } from '@/lib/AuthContext';
import { subscribeLocalData } from '@/lib/localDataStore';

const GUEST_KEY = 'selah_guest_mode_v1';

interface GateContextValue {
  // null while the initial AsyncStorage reads are in flight.
  onboarded: boolean | null;
  guest: boolean;
  loading: boolean;
  /** Mark personalization as finished (profile is already saved by the screen). */
  completeOnboarding: () => void;
  /** Wipe the profile and send the user back through personalization. */
  restartOnboarding: () => Promise<void>;
  /** Continue into the app without an account. */
  continueAsGuest: () => Promise<void>;
  /** Leave guest mode (e.g. a guest choosing to sign in) — routes back to the gate. */
  exitGuest: () => Promise<void>;
}

const GateContext = createContext<GateContextValue | undefined>(undefined);

export function GateProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [guest, setGuest] = useState(false);

  // Hydrate from storage and stay in sync when profile sync/onboarding changes it.
  useEffect(() => {
    let mounted = true;
    const refresh = () => Promise.all([readOnboardingProfile(), AsyncStorage.getItem(GUEST_KEY)]).then(
      ([profile, guestFlag]) => {
        if (!mounted) return;
        setOnboarded(!!profile?.completed);
        setGuest(guestFlag === 'true');
      },
    );
    refresh();
    const unsubscribe = subscribeLocalData('onboardingProfile', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // A real session supersedes guest mode — drop the flag once signed in.
  useEffect(() => {
    if (session && guest) {
      setGuest(false);
      AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
    }
  }, [session, guest]);

  const completeOnboarding = useCallback(() => setOnboarded(true), []);

  const restartOnboarding = useCallback(async () => {
    await clearOnboardingProfile();
    setOnboarded(false);
  }, []);

  const continueAsGuest = useCallback(async () => {
    await AsyncStorage.setItem(GUEST_KEY, 'true');
    setGuest(true);
  }, []);

  const exitGuest = useCallback(async () => {
    await AsyncStorage.removeItem(GUEST_KEY);
    setGuest(false);
  }, []);

  const value = useMemo<GateContextValue>(
    () => ({
      onboarded,
      guest,
      loading: onboarded === null,
      completeOnboarding,
      restartOnboarding,
      continueAsGuest,
      exitGuest,
    }),
    [onboarded, guest, completeOnboarding, restartOnboarding, continueAsGuest, exitGuest],
  );

  return <GateContext.Provider value={value}>{children}</GateContext.Provider>;
}

export function useGate(): GateContextValue {
  const ctx = useContext(GateContext);
  if (!ctx) throw new Error('useGate must be used within a GateProvider');
  return ctx;
}
