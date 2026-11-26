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
import { useFirstReading } from '@/lib/firstReading';
import { useJourney } from '@/lib/useJourney';
import { markPrimePromptReasked, markPrimePromptSeen, primePromptAvailability } from './primePrompt';
import { useStreakDetails } from '@/lib/useStreak';
import { hasNotificationPermission } from '@/lib/notifications/scheduler';
import { setNotificationPrimeBusy } from './primeBusy';
import {
  effectiveNotificationPreference,
  useNotificationPermission,
} from '@/lib/notifications/useNotificationPermission';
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
  const { firstReading } = useFirstReading();
  const { active: journey } = useJourney();
  // What tomorrow brings, for the ask after a sealed day ("Tomorrow: …").
  const nextDay = journey?.days?.find(d => !d.completed) ?? null;
  const nextHook = nextDay ? nextDay.hook ?? nextDay.theme : null;
  // Two kinds of quiet during the onboarding hand-off. Before the reading has
  // started ('pending') nothing may ask, and any moment is dropped. WHILE the
  // first reading is open, incidental moments are still dropped, but the day's
  // own seal fires `journey_day_completed` from that very screen and is held
  // to surface on Home a beat later — dropping it too was why the first
  // reader never got asked.
  const handoffPending = firstReading?.phase === 'pending';
  const handoffReading =
    firstReading?.phase === 'reading' && firstReading.journeyId === journey?.id &&
    pathname.startsWith('/journey/');
  const suppressed = handoffPending || handoffReading;
  const segments = useSegments();
  const isCurrent = useLocalDataOwner();
  const [storedPreference] = useNotificationPreference();
  const [permissionGranted, refreshPermission] = useNotificationPermission();
  // Reminders "on" for the account but not permitted on THIS device (an iOS
  // reader on a fresh Android install) still deserve the opt-in prompt here.
  const preference = effectiveNotificationPreference(storedPreference, permissionGranted);
  const [moment, setMoment] = useState<NotificationValueMoment | null>(null);
  const [visible, setVisible] = useState(false);
  const offered = useRef(false);
  const reasking = useRef(false);
  // The streak when the moment surfaces on Home (this seal's day included).
  const streakNow = useStreakDetails().current;
  const [appActive, setAppActive] = useState(AppState.currentState === null || AppState.currentState === 'active');
  const appReady = !authLoading && !gateLoading && !!onboarded && (!!session || guest) &&
    pathname !== '/auth/callback' && routeRedirectTarget(segments[0], onboarded, !!session || guest) === null;

  const trigger = useCallback((next: NotificationValueMoment) => {
    if (!isCurrent() || offered.current || handoffPending) return;
    // Inside the first reading only its own seal (or leaving it) may queue; a highlight or an
    // explanation on the way is dropped rather than saved up for Home.
    // Leaving the first reading unfinished is held for Home the same way.
    if (handoffReading && next !== 'journey_day_completed' && next !== 'day_one_left') return;
    setMoment(previous => previous ?? next);
  }, [isCurrent, handoffPending, handoffReading]);

  // While an invitation is queued or showing, a queued store-review ask stands
  // down so the two never stack on one celebration.
  useEffect(() => {
    setNotificationPrimeBusy(moment != null || visible);
  }, [moment, visible]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // An action while reminders are already enabled (or the app is gated)
    // must not linger and surface later when settings or auth change.
    if (preference !== 'off' || !appReady || handoffPending) {
      setMoment(null);
      setVisible(false);
      return;
    }
    if (handoffReading) {
      // Hold the moment; it is offered once the seal has carried them to Home.
      setVisible(false);
      return;
    }
    const eligibility = { preference, moment, pathname, appReady, appActive, hasSeen: offered.current };
    if (!shouldOfferNotificationPrime(eligibility)) return;
    let cancelled = false;
    // Allow the action, keyboard and destination screen transition to settle.
    // Native sheets additionally wait for onDismiss before queuing the moment.
    const timer = setTimeout(() => {
      void (async () => {
        const [availability, latestPreference, latestPermission] = await Promise.all([
          primePromptAvailability({ moment, streak: streakNow }), readNotificationPreferenceData(), hasNotificationPermission().catch(() => null),
        ]);
        if (cancelled || !isCurrent()) return;
        if (!shouldOfferNotificationPrime({
          ...eligibility,
          preference: effectiveNotificationPreference(latestPreference, latestPermission),
          hasSeen: !availability.available || offered.current,
        })) {
          setMoment(null);
          return;
        }
        offered.current = true;
        reasking.current = availability.reask;
        setVisible(true);
      })().catch(() => {});
    }, 700);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [preference, moment, pathname, appReady, appActive, isCurrent, handoffPending, handoffReading, streakNow]);

  return (
    <NotificationPrimeContext.Provider value={trigger}>
      {children}
      <NotificationPrePrime
        visible={visible && appReady && !suppressed}
        moment={moment}
        journeyId={journey?.id ?? null}
        nextHook={nextHook}
        reask={reasking.current}
        onShow={() => {
          void (reasking.current ? markPrimePromptReasked() : markPrimePromptSeen());
          if (moment) track('notification_prime_shown', reasking.current ? { moment, reask: true } : { moment });
        }}
        onClose={() => { setVisible(false); setMoment(null); void refreshPermission(); }}
      />
    </NotificationPrimeContext.Provider>
  );
}
