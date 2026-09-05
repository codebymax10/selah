import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { usePathname, useSegments } from 'expo-router';
import NotificationPrePrime from '@/components/NotificationPrePrime';
import { track } from '@/lib/analytics';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { routeRedirectTarget } from '@/lib/routeGate';
import { readNotificationPreferenceData } from '@/lib/localDataStore';
import { useNotificationPreference } from '@/lib/useNotificationPreference';
import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import { hasSeenPrimePrompt, markPrimePromptSeen } from './primePrompt';
import { shouldOfferNotificationPrime, type NotificationValueMoment } from './primePromptEligibility';

const NotificationPrimeContext = createContext<(moment: NotificationValueMoment) => void>(() => {});
export const useNotificationPrime = () => useContext(NotificationPrimeContext);

// iOS must finish dismissing the native sheet before another Modal can present.
// Android has no onDismiss callback, so release the request when visible clears.
export function useNotificationPrimeOnDismiss(visible: boolean) {
  const trigger = useNotificationPrime();
  const pending = useRef<NotificationValueMoment | null>(null);
  const request = useCallback((moment: NotificationValueMoment) => { pending.current = moment; }, []);
  const onDismiss = useCallback(() => {
    if (!pending.current) return;
    trigger(pending.current);
    pending.current = null;
  }, [trigger]);
  useEffect(() => {
    if (Platform.OS !== 'ios' && !visible) onDismiss();
  }, [visible, onDismiss]);
  return { request, onDismiss };
}

export function NotificationPrimeProvider({ children }: { children: ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading } = useGate();
  const pathname = usePathname();
  const segments = useSegments();
  const isCurrent = useLocalDataOwner();
  const [preference] = useNotificationPreference();
  const [moment, setMoment] = useState<NotificationValueMoment | null>(null);
  const [visible, setVisible] = useState(false);
  const offered = useRef(false);
  const [appActive, setAppActive] = useState(AppState.currentState === null || AppState.currentState === 'active');
  const appReady = !authLoading && !gateLoading && !!onboarded && (!!session || guest) &&
    pathname !== '/auth/callback' && routeRedirectTarget(segments[0], onboarded, !!session || guest) === null;

  const trigger = useCallback((next: NotificationValueMoment) => {
    if (isCurrent() && !offered.current) setMoment(previous => previous ?? next);
  }, [isCurrent]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // An action while reminders are already enabled (or the app is gated)
    // must not linger and surface later when settings or auth change.
    if (preference !== 'off' || !appReady) {
      setMoment(null);
      return;
    }
    const eligibility = { preference, moment, pathname, appReady, appActive, hasSeen: offered.current };
    if (!shouldOfferNotificationPrime(eligibility)) return;
    let cancelled = false;
    // Allow the action, keyboard and destination screen transition to settle.
    // Native sheets additionally wait for onDismiss before queuing the moment.
    const timer = setTimeout(() => {
      void (async () => {
        const [hasSeen, storedPreference] = await Promise.all([
          hasSeenPrimePrompt(), readNotificationPreferenceData(),
        ]);
        if (cancelled || !isCurrent()) return;
        if (!shouldOfferNotificationPrime({
          ...eligibility, preference: storedPreference, hasSeen: hasSeen || offered.current,
        })) {
          setMoment(null);
          return;
        }
        offered.current = true;
        setVisible(true);
      })().catch(() => {});
    }, 700);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [preference, moment, pathname, appReady, appActive, isCurrent]);

  return (
    <NotificationPrimeContext.Provider value={trigger}>
      {children}
      <NotificationPrePrime
        visible={visible && appReady}
        onShow={() => {
          void markPrimePromptSeen();
          if (moment) track('notification_prime_shown', { moment });
        }}
        onClose={() => { setVisible(false); setMoment(null); }}
      />
    </NotificationPrimeContext.Provider>
  );
}
