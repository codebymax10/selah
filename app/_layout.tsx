import { useEffect, useRef } from 'react';
import { Appearance, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useGlobalSearchParams, usePathname, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { PostHogProvider } from 'posthog-react-native';
import { posthog } from '@/lib/posthog';
import { track } from '@/lib/analytics';
import * as Notifications from 'expo-notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { GateProvider, useGate } from '@/lib/GateContext';
import { LocalDataScopeGate } from '@/lib/LocalDataScopeGate';
import { purgeRemoteGuestAppData } from '@/lib/guestDataPrivacy';
import { subscribeLocalData } from '@/lib/localDataStore';
import { primeLastReadSnapshot } from '@/lib/useLastRead';
import { primeTranslationSnapshot } from '@/lib/useTranslation';
import { primeAskHistorySnapshot } from '@/lib/useAskHistory';
import { primeLibrarySnapshot } from '@/lib/useLibrary';
import { primeReaderSettingsSnapshot } from '@/lib/useBibleReaderSettings';
import { primeOnboardingProfileSnapshot } from '@/lib/useOnboardingProfile';
import { warmChapterFromDisk } from '@/lib/bibleApi';
import {
  configureNotificationHandler,
  rescheduleNotifications,
} from '@/lib/notifications/scheduler';
import { AccountUpsellModal } from '@/components/AccountUpsellModal';
import SelahLoadingScreen from '@/components/SelahLoadingScreen';
import WrapText from '@/components/WrapText';
import { useFonts, SourceSerif4_400Regular, SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import {
  Newsreader_300Light,
  Newsreader_300Light_Italic,
  Newsreader_400Regular,
  Newsreader_400Regular_Italic,
  Newsreader_500Medium,
  Newsreader_500Medium_Italic,
  Newsreader_600SemiBold,
  Newsreader_600SemiBold_Italic,
} from '@expo-google-fonts/newsreader';
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: 'https://1c580c7e159ea88e06e01b1382d9c9fe@o4511590680625152.ingest.us.sentry.io/4511590689013760',

  // Keep PII (IP address, etc.) out of crash events. Users type private prayers
  // in this app, so we report only technical crash data.
  sendDefaultPii: false,

  // Only report from real (production) builds — keep local dev noise out.
  enabled: !__DEV__,

  // Belt-and-suspenders PII scrub: strip IP address, email, and username from
  // every event before it leaves the device — even if a future change flips
  // sendDefaultPii. Keeps our privacy policy honest (no IP / no location).
  beforeSend(event) {
    if (event.user) {
      delete event.user.ip_address;
      delete event.user.email;
      delete event.user.username;
    }
    return event;
  },

  // Enable Logs
  enableLogs: true,

  // NO Session Replay. Replay's buffer mode (replaysOnErrorSampleRate) captures
  // a masked screenshot EVERY SECOND on the main thread — its redact pass walks
  // the whole view hierarchy (heavy on our per-word <Text> Bible screens) and
  // cost 60–75ms per tick, a visible app-wide hitch during slow scrolling
  // (getsentry/sentry-react-native#5096). It runs even with `enabled: false`,
  // so dev builds stuttered too. With maskAllText/Images/Vectors the replays
  // were gray boxes anyway (screens show private prayers); the trade wasn't
  // worth it. Don't re-add without re-measuring frame stalls.
  integrations: [
    Sentry.feedbackIntegration(),
  ],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

// Keep the app shell light. Bible reading has its own page-specific theme.
Appearance.setColorScheme('light');

// How daily-verse notifications present while the app is open (quiet, no badge).
configureNotificationHandler();

// Single routing state machine for the whole app:
//   not onboarded            → /onboarding (personalization comes first)
//   onboarded, no session/guest → /(auth)/sign-in
//   onboarded + session/guest   → /(tabs)
// Centralizing every redirect here avoids navigation races between screens.
// The gate's routing decision for the current location — null when the user is
// allowed to stay. Shared with ScreenTracker, so analytics never records the
// transient pre-redirect route (cold start lands on "/" for a frame before the
// gate sends a new user to /onboarding — that must not become a "Home" view).
function routeRedirectTarget(
  seg0: string | undefined,
  onboarded: boolean,
  authed: boolean,
): '/onboarding' | '/(auth)/sign-in' | '/(tabs)' | null {
  const inOnboarding = seg0 === 'onboarding';
  const inAuth = seg0 === '(auth)';
  // Terms/Privacy are linked from onboarding and sign-in — reading them must
  // not count as leaving those gates, or the redirect bounces the page away.
  const inLegal = seg0 === 'legal';

  if (!onboarded) return inOnboarding || inLegal ? null : '/onboarding';
  if (!authed) return inAuth || inLegal ? null : '/(auth)/sign-in';
  return inOnboarding || inAuth || seg0 === undefined ? '/(tabs)' : null;
}

function useProtectedRoute() {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading } = useGate();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (authLoading || gateLoading || onboarded === null) return;

    const target = routeRedirectTarget(segments[0], onboarded, !!session || guest);
    if (target) router.replace(target);
  }, [session, guest, onboarded, authLoading, gateLoading, segments, router]);
}

function RootNavigator() {
  const { loading: authLoading } = useAuth();
  const { loading: gateLoading } = useGate();
  useProtectedRoute();

  // Hold the cream loading surface until auth + gate state resolve, so we never
  // flash the wrong screen before the redirect lands. Matches the data-scope
  // veil, so the whole "settling in" sequence reads as one screen.
  if (authLoading || gateLoading) return <SelahLoadingScreen />;

  return <Stack screenOptions={{ headerShown: false }} />;
}

function GuestDataPrivacyGate() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.is_anonymous) return;
    // Keep the anonymous session for AI quota enforcement, but never sync
    // profile/library/progress/journey data for a guest.
    purgeRemoteGuestAppData(user).catch(error => {
      console.warn('[guest privacy] remote app-data cleanup failed', error);
    });
  }, [user]);

  return null;
}

// Primes synchronous snapshots of the persisted local data, so every screen's
// FIRST render already shows the reader's real content — no paint-with-defaults
// followed by a repaint a tick later when AsyncStorage resolves (the flash on a
// tab's first open). Lives under LocalDataScopeGate, so it runs only once the
// per-user storage scope is active (and re-runs on account switch, when the
// gate remounts its children):
//   1. Snapshot last-read + translation, so the Bible reader's first render
//      targets the reader's actual chapter — not Genesis 1 / WEB defaults —
//      then warm that chapter from the on-disk cache into memory, so opening
//      the Bible tab is a cache hit (no fetch, no spinner).
//   2. Snapshot the ask history, library, reader settings, and onboarding
//      profile — the stores the tab screens paint from on first mount.
// Renders nothing. A first-time reader has no persisted data, so everything
// resolves to the same defaults the hooks start from.
function LocalDataPrimeGate() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [lastRead, translation] = await Promise.all([
          primeLastReadSnapshot(),
          primeTranslationSnapshot(),
          primeAskHistorySnapshot(),
          primeLibrarySnapshot(),
          primeReaderSettingsSnapshot(),
          primeOnboardingProfileSnapshot(),
        ]);
        if (cancelled) return;
        await warmChapterFromDisk(lastRead.bookId, lastRead.chapter, translation);
      } catch {
        // Priming is best-effort — the screens fall back to hydrating on mount.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}

// Drives the local daily-verse engine. Renders nothing.
//  • Re-queues the rolling notification window on launch, on every foreground
//    (so the verses stay fresh against new highlights/journey progress), and
//    whenever the reader changes their notification preference or rhythm.
//  • Routes taps: a journey ping deep-links to that day; a verse ping just opens
//    the app (its "Worth returning to" card is already on Home).
function NotificationGate() {
  const router = useRouter();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledResponseId = useRef<string | null>(null);

  useEffect(() => {
    rescheduleNotifications();
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') rescheduleNotifications();
    });
    const unsubPref = subscribeLocalData('notificationPreference', rescheduleNotifications);
    const unsubRhythm = subscribeLocalData('notificationRhythm', rescheduleNotifications);
    // Completing a journey day (or saving a verse) changes what the next ping
    // should say. Rebuild immediately so a queued ping never advertises a day
    // you've already finished — instead of waiting for the next foreground.
    const unsubJourney = subscribeLocalData('journey', rescheduleNotifications);
    const unsubLibrary = subscribeLocalData('library', rescheduleNotifications);
    return () => {
      appStateSub.remove();
      unsubPref();
      unsubRhythm();
      unsubJourney();
      unsubLibrary();
    };
  }, []);

  useEffect(() => {
    if (!lastResponse) return;
    // `useLastNotificationResponse` retains the last tap and replays it on remount
    // AND on the next cold launch — which would deep-link into a journey when the
    // reader actually just opened the app normally. Handle each response once (by
    // id), then clear the native cache so a stale tap can't re-navigate later.
    const id = lastResponse.notification.request.identifier;
    if (handledResponseId.current === id) return;
    handledResponseId.current = id;

    const route = lastResponse.notification.request.content.data?.route;
    const kind = lastResponse.notification.request.content.data?.kind;
    track('notification_opened', { kind: typeof kind === 'string' ? kind : 'unknown' });
    // Only deep-link genuine targets (journey days). Verse pings carry the Home
    // route — tapping them just opens the app, no forced tab switch.
    if (typeof route === 'string' && route.startsWith('/journey/')) {
      router.push(route as never);
    }
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }, [lastResponse, router]);

  return null;
}

// Expo Router renders this in place of any route/layout that throws during
// render, instead of a blank white screen. Also forwards the error to Sentry.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <View style={errorStyles.root}>
      <View style={errorStyles.card}>
        <Text style={errorStyles.kicker}>SELAH</Text>
        <WrapText text="Something interrupted us" style={errorStyles.title} />
        <WrapText
          text="A quiet hiccup on our end. Your saved highlights, notes, and reading are safe."
          style={errorStyles.body}
        />
        <Pressable
          onPress={retry}
          style={({ pressed }) => [errorStyles.button, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={errorStyles.buttonLabel}>Try again</Text>
        </Pressable>
      </View>
    </View>
  );
}

const errorStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5EFE5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: { alignItems: 'center', maxWidth: 360 },
  kicker: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 3,
    color: '#A99888',
    marginBottom: 18,
  },
  title: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: '#33241A',
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: '#83715F',
    textAlign: 'center',
    marginBottom: 28,
  },
  button: {
    backgroundColor: '#C4834A',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 100,
  },
  buttonLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    color: '#FBF7F0',
    letterSpacing: 0.2,
  },
});

// Route paths → stable human screen names. Dynamic segments collapse to one
// name (every /journey/<n> is "Journey Day") so dashboards don't splinter a
// screen into per-parameter entries.
const SCREEN_NAMES: Record<string, string> = {
  '/': 'Home',
  '/bible': 'Bible',
  '/ask': 'Ask',
  '/study': 'Library',
  '/account': 'Account',
  '/onboarding': 'Onboarding',
  '/sign-in': 'Sign In',
  '/journey/new': 'Journey Chooser',
  '/journey/custom': 'Journey Custom',
};

function screenNameFor(pathname: string): string {
  const named = SCREEN_NAMES[pathname];
  if (named) return named;
  if (/^\/journey\/\d+$/.test(pathname)) return 'Journey Day';
  if (pathname.startsWith('/legal/')) return 'Legal';
  return pathname;
}

function ScreenTracker() {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading } = useGate();
  const segments = useSegments();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const previousPathname = useRef<string | undefined>(undefined);

  // Only record routes the gate lets the user stay on. While auth/gate state is
  // resolving, or a redirect is pending, the current pathname is a transient
  // artifact of navigation settling — not a screen anyone saw.
  const settled =
    !authLoading &&
    !gateLoading &&
    onboarded !== null &&
    pathname !== '/auth/callback' &&
    routeRedirectTarget(segments[0], onboarded, !!session || guest) === null;

  useEffect(() => {
    if (!settled) return;
    if (previousPathname.current !== pathname) {
      posthog.screen(screenNameFor(pathname), {
        pathname,
        previous_screen: previousPathname.current ? screenNameFor(previousPathname.current) : null,
      });
      previousPathname.current = pathname;
    }
  }, [settled, pathname, params]);

  return null;
}

function RootLayout() {
  const [fontsLoaded] = useFonts({
    SourceSerif4_400Regular,
    SourceSerif4_600SemiBold,
    Newsreader_300Light,
    Newsreader_300Light_Italic,
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium,
    Newsreader_500Medium_Italic,
    Newsreader_600SemiBold,
    Newsreader_600SemiBold_Italic,
  });

  // Hold the cream parchment (no wordmark) until custom fonts are ready —
  // rendering the SELAH text now would fall back to the system font and break
  // the serif design. The mark appears once fonts load and the gates below run.
  if (!fontsLoaded) return <SelahLoadingScreen showMark={false} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        <PostHogProvider
          client={posthog}
          autocapture={{
            captureScreens: false,
            captureTouches: false,
          }}
        >
          <AuthProvider>
            <LocalDataScopeGate>
              <GateProvider>
                <ScreenTracker />
                <GuestDataPrivacyGate />
                <LocalDataPrimeGate />
                <NotificationGate />
                <RootNavigator />
                <AccountUpsellModal />
              </GateProvider>
            </LocalDataScopeGate>
          </AuthProvider>
        </PostHogProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Sentry.wrap enables native crash context + touch/navigation breadcrumbs.
export default Sentry.wrap(RootLayout);
