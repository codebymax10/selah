import { useEffect, useRef } from 'react';
import {
  AppState,
  InteractionManager,
  Platform,
  useColorScheme,
  View,
} from 'react-native';
import { Stack, useGlobalSearchParams, usePathname, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { PostHogProvider } from 'posthog-react-native';
import { posthog } from '@/lib/posthog';
import { track } from '@/lib/analytics';
import { noteDayOpenSource } from '@/lib/journey/dayOpenSource';
import * as Notifications from 'expo-notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { GateProvider, useGate } from '@/lib/GateContext';
import { LocalDataScopeGate } from '@/lib/LocalDataScopeGate';
import { purgeRemoteGuestAppData } from '@/lib/guestDataPrivacy';
import { readJourneyData, subscribeLocalData } from '@/lib/localDataStore';
import { canDeliverNotificationRoute, routeRedirectTarget } from '@/lib/routeGate';
import {
  configureNotificationHandler,
  rescheduleNotifications,
} from '@/lib/notifications/scheduler';
import { NotificationPrimeProvider } from '@/lib/notifications/NotificationPrimeProvider';
import { scheduleWidgetSync, syncWidgets } from '@/lib/widgets/syncWidgets';
import { clearPendingWidgetTarget, usePendingWidgetTarget } from '@/lib/widgets/pendingWidgetTarget';
import { useLastRead } from '@/lib/useLastRead';
import { useTranslation } from '@/lib/useTranslation';
import { setVerseTarget } from '@/lib/verseTarget';
import { AccountUpsellModal } from '@/components/AccountUpsellModal';
import AuthHandoffVeil from '@/components/AuthHandoffVeil';
import LaunchCover from '@/components/LaunchCover';
import SelahLaunchScreen from '@/components/SelahLaunchScreen';
import RecoveryScreen from '@/components/RecoveryScreen';
import { releaseLaunchCover } from '@/lib/launchCover';
import { NativeLaunchScreen, NativeTabBar } from '@/modules/liquid-glass';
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
import { Colors } from '@/constants/Colors';
import { initAppearance, setAppearanceLightLock, useWindowStyle } from '@/lib/useAppearance';

// Expo Router normally releases the OS splash as soon as its navigation
// container mounts, which can be before React has painted anything. Hold it
// only until LaunchCover — the app's own copy of the "S" — has painted, then
// hand off (LaunchCover hides it). The OS splash wears the PHONE's theme and
// the cover wears the app's, so holding the OS splash any longer meant a
// dark-phone reader watched a black "S" for the whole cold start.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 300, fade: true });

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

// App-wide appearance: follows the stored Light/Dark/System preference
// (Account → Appearance). Until the preference loads the app follows the
// system scheme — the correct first frame for the 'system' default.
initAppearance();

// How daily-verse notifications present while the app is open (quiet, no badge).
configureNotificationHandler();

// Single routing state machine for the whole app:
//   not onboarded            → /onboarding (personalization comes first)
//   onboarded, no session/guest → /(auth)/sign-in
//   onboarded + session/guest   → /(tabs)
// Centralizing every redirect here avoids navigation races between screens.
function useProtectedRoute() {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading, firstReadingPending } = useGate();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (authLoading || gateLoading || onboarded === null) return;

    const target = routeRedirectTarget(segments[0], onboarded, !!session || guest, firstReadingPending);
    if (target) router.replace(target);
  }, [session, guest, onboarded, authLoading, gateLoading, firstReadingPending, segments, router]);

  // Everything before the tabs (launch screen, onboarding, sign-in) is always
  // light; the saved dark/system preference only applies once the reader is
  // inside the app.
  useEffect(() => {
    if (authLoading || gateLoading || onboarded === null) return;
    setAppearanceLightLock(!(onboarded && (!!session || guest)));
  }, [session, guest, onboarded, authLoading, gateLoading]);
}

// Releases the cold-launch cover once the gate's chosen first screen has
// actually painted (the OS splash itself is already gone — LaunchCover let it
// go the moment the cover painted).
function useReleaseLaunchCoverWhenReady() {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading, firstReadingPending } = useGate();
  const segments = useSegments();
  const segment = segments[0];
  const hidden = useRef(false);

  useEffect(() => {
    if (hidden.current || authLoading || gateLoading || onboarded === null) return;

    // A null target means the current route is the route the gate chose, rather
    // than the temporary root screen Expo Router starts on.
    const target = routeRedirectTarget(segment, onboarded, !!session || guest, firstReadingPending);
    if (target !== null) return;

    let cancelled = false;
    let firstFrame: number | undefined;
    let secondFrame: number | undefined;
    const interaction = InteractionManager.runAfterInteractions(() => {
      // Let the destination screen commit and paint before uncovering it. This
      // also keeps the initial stack replacement animation behind the cover.
      firstFrame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(() => {
          if (cancelled) return;
          hidden.current = true;
          NativeLaunchScreen.hide();
          releaseLaunchCover();
        });
      });
    });

    return () => {
      cancelled = true;
      interaction.cancel();
      if (firstFrame !== undefined) cancelAnimationFrame(firstFrame);
      if (secondFrame !== undefined) cancelAnimationFrame(secondFrame);
    };
  }, [session, guest, onboarded, authLoading, gateLoading, firstReadingPending, segment]);
}

function RootNavigator() {
  const { loading: authLoading } = useAuth();
  const { loading: gateLoading } = useGate();
  const scheme = useColorScheme() ?? 'light';
  useProtectedRoute();
  useReleaseLaunchCoverWhenReady();

  // Covered by LaunchCover on a cold start. Render its exact twin underneath
  // anyway so nothing else can ever show through (e.g. a later account swap
  // that puts the navigator back into loading).
  if (authLoading || gateLoading) {
    return <SelahLaunchScreen />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Native-stack owns the pixels between route surfaces. Match the auth
        // parchment so Android can never expose its default white background.
        contentStyle: { backgroundColor: Colors[scheme].launchBackground },
      }}
    >
      {/* Startup should feel like the launch surface dissolves into Welcome,
          not like the user navigated forward before touching anything. */}
      <Stack.Screen name="onboarding" options={{ animation: 'none' }} />
      <Stack.Screen name="first-reading" options={{ animation: 'none' }} />
      {/* Auth handoffs animate through the persistent parchment veil. A second
          native stack slide underneath reads as an unrelated navigation. */}
      <Stack.Screen name="(auth)" options={{ animation: 'none' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
      {/* A journey passage opens in the reader over the day and pops back on
          Done / exit. No slide either way — a quick fade reads as a page turn;
          a hard cut felt choppy. */}
      <Stack.Screen name="journey/read" options={{ animation: 'fade', animationDuration: 160 }} />
      {/* A road quiz rises over the path like a game sheet and drops back. */}
      <Stack.Screen name="journey/quiz" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen
        name="auth/callback"
        // The persistent React veil supplies the only fade. Animating this
        // transient deep-link route makes Android's loading screen slide/pop.
        options={{ animation: 'none' }}
      />
    </Stack>
  );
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

// Drives the local daily-verse engine. Renders nothing.
//  • Re-queues the rolling notification window on launch, on every foreground
//    (so the verses stay fresh against new highlights/journey progress), and
//    whenever the reader changes their notification preference or rhythm.
//  • Routes taps: a journey ping deep-links to that day; a verse ping just opens
//    the app (its "Worth returning to" card is already on Home).
function NotificationGate() {
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading, firstReadingPending } = useGate();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledResponseId = useRef<string | null>(null);
  // Empty until the app's <Stack> has mounted and the gate's initial replace
  // has landed — see canDeliverNotificationRoute.
  const segments = useSegments();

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
    // A finished quiz or detour is a reading day too (streak-saver).
    const unsubRoadStops = subscribeLocalData('roadStops', rescheduleNotifications);
    return () => {
      appStateSub.remove();
      unsubPref();
      unsubRhythm();
      unsubJourney();
      unsubLibrary();
      unsubRoadStops();
    };
  }, []);

  useEffect(() => {
    if (!lastResponse) return;
    // Cold-start race: on a launch-from-tap this response is available BEFORE
    // auth/gate hydrate — the navigator isn't mounted yet, and even once it is,
    // useProtectedRoute's initial replace would stomp an early push. Hold the
    // response (the hook retains it) until the gate has settled, then navigate.
    if (authLoading || gateLoading || onboarded === null || firstReadingPending) return;
    const authed = !!session || guest;
    // On a launch-from-tap the gate settles in the SAME commit that first mounts
    // the Stack, and this effect runs before the Stack's own — so also wait for
    // the segments to show the gate's initial replace has landed.
    if (!canDeliverNotificationRoute({
      seg0: segments[0],
      onboarded,
      authed,
      firstReadingPending,
    })) return;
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
    // Only deep-link genuine targets (journey days), and only for a reader the
    // gate would let into the tabs — otherwise the sign-in/onboarding redirect
    // and this push would fight over the stack.
    if (
      typeof route === 'string' &&
      route.startsWith('/journey/') &&
      onboarded &&
      authed
    ) {
      noteDayOpenSource('notification');
      router.push(route as never);
    }
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }, [lastResponse, router, authLoading, gateLoading, onboarded, session, guest, firstReadingPending, segments]);

  return null;
}

// Drives the iOS widgets. Renders nothing.
//  • Keeps their snapshot fresh (lib/widgets/syncWidgets): on launch, on every
//    foreground/background, and whenever the data they show changes. Mounted
//    inside LocalDataScopeGate, so an account switch or sign-out remounts it and
//    republishes the new scope's data (a signed-out phone keeps no one's plan).
//  • Delivers widget taps. app/+native-intent.tsx parks the tapped target; it is
//    acted on only once the route gate has settled — the notification-tap rule
//    (canDeliverNotificationRoute) — and only for a reader the gate lets into
//    the tabs. Otherwise the tap just opened the app, which is all it can do.
function WidgetGate() {
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading, firstReadingPending } = useGate();
  const segments = useSegments();
  const [lastRead, setLastRead] = useLastRead();
  const [translation] = useTranslation();
  const pending = usePendingWidgetTarget();

  // The reader saves its place and translation without a local-data broadcast
  // (both write with notify=false), so the subscriptions below never see a
  // chapter turn or a translation switch. Watch the hooks' live values instead,
  // so Continue Reading (and the verses' wording) follow within a second.
  useEffect(() => {
    if (Platform.OS === 'ios') scheduleWidgetSync();
  }, [lastRead.bookId, lastRead.chapter, translation]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    syncWidgets();
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active' || state === 'background') syncWidgets();
    });
    const unsubs = (['journey', 'library', 'translation', 'lastRead', 'firstReading', 'onboardingProfile', 'widgetChoice'] as const)
      .map(area => subscribeLocalData(area, scheduleWidgetSync));
    return () => {
      appStateSub.remove();
      unsubs.forEach(unsub => unsub());
    };
  }, []);

  useEffect(() => {
    if (!pending) return;
    if (authLoading || gateLoading || onboarded === null || firstReadingPending) return;
    const authed = !!session || guest;
    if (!canDeliverNotificationRoute({
      seg0: segments[0],
      onboarded,
      authed,
      firstReadingPending,
    })) return;
    const { target } = pending;
    clearPendingWidgetTarget();
    track('widget_opened', { widget: target.widget, action: target.action });
    if (!onboarded || !authed) return;

    switch (target.action) {
      case 'open':
        return;
      case 'home':
        router.navigate('/(tabs)');
        return;
      case 'journey-new':
        router.push('/journey/new');
        return;
      case 'verse':
        setVerseTarget(target.verse, target.verseEnd, { bookId: target.bookId, chapter: target.chapter });
        setLastRead({ bookId: target.bookId, chapter: target.chapter });
        router.navigate('/(tabs)/bible');
        return;
      case 'read':
        setLastRead({ bookId: target.bookId, chapter: target.chapter });
        router.navigate('/(tabs)/bible');
        return;
      case 'journey':
        // The snapshot can trail the plan (a day finished on another device, a
        // plan replaced): open the day only if it still exists, else Home.
        readJourneyData()
          .then(state => {
            const days = state.active?.days.length ?? 0;
            // navigate, not push: a tap while that day is already open
            // stays on it instead of stacking a duplicate.
            if (target.day < days) {
              noteDayOpenSource('widget');
              router.navigate(`/journey/${target.day}`);
            }
            else router.navigate('/(tabs)');
          })
          .catch(() => router.navigate('/(tabs)'));
        return;
    }
  }, [pending, router, setLastRead, authLoading, gateLoading, onboarded, session, guest, firstReadingPending, segments]);

  return null;
}

// Expo Router renders this in place of any route/layout that throws during
// render, instead of a blank white screen. Also forwards the error to Sentry.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  // RecoveryScreen also uncovers the native launch screen, so this is never
  // rendered underneath a held splash.
  return (
    <RecoveryScreen
      title="Something interrupted us"
      body="A quiet hiccup on our end. Your saved highlights, notes, and reading are safe."
      onAction={retry}
    />
  );
}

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
  '/journey/read': 'Journey Reading',
  '/journey/path': 'Journey Path',
  '/journey/quiz': 'Journey Quiz',
  '/journey/detour': 'Journey Detour',
};

function screenNameFor(pathname: string): string {
  const named = SCREEN_NAMES[pathname];
  if (named) return named;
  if (/^\/journey\/\d+$/.test(pathname)) return 'Journey Day';
  return pathname;
}

function ScreenTracker() {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading, firstReadingPending } = useGate();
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
    routeRedirectTarget(segments[0], onboarded, !!session || guest, firstReadingPending) === null;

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

function AuthHandoffHost() {
  const { authHandoff } = useAuth();
  return <AuthHandoffVeil visible={authHandoff} />;
}

function RootLayout() {
  const scheme = useColorScheme() ?? 'light';
  const windowStyle = useWindowStyle();

  // Keep UIKit surfaces (native tab bar material + tint, alerts, keyboard) in
  // step with the app: the bar tints from the JS-resolved scheme, but the
  // window override gets the PREFERENCE ('unspecified' for Match system) —
  // pushing the resolved scheme there would pin the window and the app could
  // never follow the phone again.
  useEffect(() => {
    if (Platform.OS === 'ios') NativeTabBar.setAppearance(scheme, windowStyle);
  }, [scheme, windowStyle]);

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

  // LaunchCover is the app's "S" splash, mounted from the very first React
  // frame and kept in the same tree position while fonts load and the tree
  // beneath it mounts, so it never remounts or flickers. The route gate
  // releases it once the first real screen has painted.
  return (
    <View style={{ flex: 1, backgroundColor: Colors[scheme].launchBackground }}>
      {fontsLoaded ? (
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
                <View style={{ flex: 1, backgroundColor: Colors[scheme].launchBackground }}>
                  <LocalDataScopeGate>
                    <GateProvider>
                      <ScreenTracker />
                      <GuestDataPrivacyGate />
                      <NotificationGate />
                      <WidgetGate />
                      <NotificationPrimeProvider>
                        <RootNavigator />
                        <AccountUpsellModal />
                      </NotificationPrimeProvider>
                    </GateProvider>
                  </LocalDataScopeGate>
                  <AuthHandoffHost />
                </View>
              </AuthProvider>
            </PostHogProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      ) : null}
      <LaunchCover />
    </View>
  );
}

// Sentry.wrap enables native crash context + touch/navigation breadcrumbs.
export default Sentry.wrap(RootLayout);
