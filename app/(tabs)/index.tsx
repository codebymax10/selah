import { useKeyedAsyncResult } from '@/lib/useKeyedAsyncResult';
import { isTranslation } from '@/constants/BibleBooks';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  InteractionManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { pickReturnVerse, returnVerseEyebrow, type ReturnVerse } from '@/lib/notifications/dailyContent';
import { useCurrentDayKey, useStreakDetails } from '@/lib/useStreak';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { scheduleUserDataSync } from '@/lib/userDataSync';
import { primeJourneySnapshot, useJourney } from '@/lib/useJourney';
import { openFirstReading, useFirstReading } from '@/lib/firstReading';
import { STARTER_JOURNEYS, isBookJourney, suggestNextJourney, type NextJourneySuggestion } from '@/constants/StarterJourneys';
import { prefetchChapters } from '@/lib/bibleApi';
import JourneyCard from '@/components/JourneyCard';
import FeelingCard from '@/components/FeelingCard';
import WidgetIntroCard from '@/components/WidgetIntroCard';
import WidgetGuideModal from '@/components/WidgetGuideModal';
import { useWidgetIntro } from '@/lib/widgets/useWidgetIntro';
import StreakModal from '@/components/StreakModal';
import { setVerseTarget } from '@/lib/verseTarget';
import { generateDevotional } from '@/lib/quickDevotional';
import { useTranslation } from '@/lib/useTranslation';
import { usePassageTextState } from '@/lib/usePassageText';
import { NativeTabBar } from '@/modules/liquid-glass';
import WrapText from '@/components/WrapText';
import StatusBarShield from '@/components/StatusBarShield';
import { quoteVerse } from '@/lib/quoteVerse';
import { claimNavigation } from '@/lib/navigationGuard';
import { HOME_IS_PATH } from '@/constants/featureFlags';
import PathHome from '@/components/home/PathHome';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = Easing.out(Easing.cubic);

function getGreeting(): string {
  return 'Hello';
}


// ─────────────────────────────────────────────────────────────────────────────
// The material system. One rule governs every surface: only opaque surfaces
// carry shadows. The greeting is bare type; the prayer reply card is fused
// ivory; the highlight thread is a translucent margin-rule block.
// ─────────────────────────────────────────────────────────────────────────────
const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.22)',
    floor: ['rgba(58, 39, 22, 0)', 'rgba(58, 39, 22, 0.05)'] as [string, string],
    // the illuminated plate — the screen's one elevated focal object: the same
    // warm ivory as the cards, but opaque and lifted so it stays the hero, with
    // terracotta tooling so its accents read in the app's family, not a gold one
    plate: ['#FFFDF9', '#FAF3E8', '#F3EAD9'] as [string, string, string],
    plateAmbient: 0.16,
    plateKey: 0.10,
    plateContact: 0.09,
    // the breath — a warm terracotta bloom behind the plate that swells and
    // recedes on a slow respiratory cycle. The screen's one living element, and
    // the meaning of the word "Selah" (a pause, a held breath) made physical.
    glow: '#B5622E',
    glowFill: 'rgba(181, 98, 46, 0.7)',
    breathMark: 'rgba(181, 98, 46, 0.55)',
    shadow: '#3A2716',
    shadowDeep: '#3A2716',
    gilt: '#B5622E',
    giltFrame: 'rgba(181, 98, 46, 0.22)',
    giltRule: 'rgba(181, 98, 46, 0.55)',
    plateInk: '#33241A',
    // the reader excerpt — the card's interior is the Bible tab in miniature,
    // so it uses the reader's flat background; this fade must end on exactly
    // that color (Colors.light.background).
    readerFade: ['rgba(250, 248, 245, 0)', '#FAF8F5'] as [string, string],
    plateAction: 'rgba(181, 98, 46, 0.78)',
    // the reply card + satellites — subtle translucent surfaces, matched to the
    // onboarding option/auth buttons: faint ivory wash, soft warm hairline. The
    // terracotta band fused below is the one solid-accent primary action.
    card: 'rgba(255, 251, 244, 0.62)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    cardInk: '#33241A',
    placeholder: '#968675',
    divider: 'rgba(74, 52, 32, 0.09)',
    // satellites
    rowFill: 'rgba(255, 251, 244, 0.62)',
    rowFillPressed: 'rgba(244, 235, 222, 0.74)',
    threadRule: 'rgba(181, 98, 46, 0.32)',
    // inks on parchment
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentPressed: '#A4551F',
    onAccent: '#FBF6EE',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.30)',
  },
  dark: {
    // Warm espresso-black, matched to the journey screens' dark ground — the
    // home must never drift cool/gray against the rest of the dark app.
    bg: '#151312',
    overlay: 'transparent',
    floor: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.35)'] as [string, string],
    plate: ['#2A2825', '#242220', '#1F1D1B'] as [string, string, string],
    plateAmbient: 0.5,
    plateKey: 0.35,
    plateContact: 0.3,
    glow: '#D89A5A',
    glowFill: 'rgba(216, 154, 90, 0.9)',
    breathMark: 'rgba(217, 169, 113, 0.62)',
    shadow: '#000000',
    shadowDeep: '#000000',
    gilt: '#DFB077',
    giltFrame: 'rgba(224, 186, 128, 0.50)',
    giltRule: 'rgba(224, 186, 128, 0.55)',
    plateInk: '#F5EFE4',
    readerFade: ['rgba(20, 18, 16, 0)', '#141210'] as [string, string],
    plateAction: '#D89B66',
    card: 'rgba(255, 255, 255, 0.09)',
    cardBorder: 'rgba(255, 255, 255, 0.17)',
    cardInk: '#F6F4F0',
    placeholder: '#B8B3AB',
    divider: 'rgba(255, 255, 255, 0.14)',
    rowFill: 'rgba(255, 255, 255, 0.09)',
    rowFillPressed: 'rgba(255, 255, 255, 0.17)',
    threadRule: 'rgba(216, 155, 102, 0.42)',
    ink: '#F6F4F0',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    accent: '#E0A672',
    accentPressed: '#C68A54',
    onAccent: '#211307',
    accentTint: 'rgba(255, 255, 255, 0.07)',
    accentBorder: 'rgba(216, 155, 102, 0.38)',
  },
} as const;

// The entrance plays on cold open only — replaying it on every tab return
// reads as jank rather than ceremony.
let entrancePlayed = false;

// Home is the reading path (constants/featureFlags HOME_IS_PATH); the
// card-based Home below stays one switch away.
export default function HomeScreen() {
  return HOME_IS_PATH ? <PathHome /> : <ClassicHome />;
}

function ClassicHome() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const { profile, loading: profileLoading } = useOnboardingProfile();
  const [, setLastRead] = useLastRead();
  const { highlights, notes, reflections, insights } = useLibrary();
  const { active: journey, history: journeyHistory, loading: journeyLoading, startStarter } = useJourney();
  const { exitGuest } = useGate();
  const {
    user,
    isSignedIn,
    authHandoff,
    completeAuthHandoff,
  } = useAuth();

  const { firstReading } = useFirstReading();

  // The hand-off after a finished journey: with no active plan and at least one
  // completed, the journey card suggests the next step — curated ordering,
  // filtered against everything already finished (newest history entry is the
  // one just completed).
  const nextSuggestion = useMemo(
    () => {
      if (journey) return null;
      if (journeyHistory.length > 0) return suggestNextJourney(journeyHistory[0], journeyHistory);
      const starter = firstReading?.phase === 'ready' ? STARTER_JOURNEYS.find(s => s.key === firstReading.starterKey) : null;
      return starter ? { kind: 'starter' as const, starter } : null;
    },
    [journey, journeyHistory, firstReading],
  );
  const [translation] = useTranslation();
  // The reflection, once generated, is cached. The × minimizes it (collapsed=true)
  // rather than deleting it, so tapping "Reflect on this" again brings the same
  // text back instead of spending another AI call.
  const [devotionalCollapsed, setDevotionalCollapsed] = useState(false);

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';

  const activityTimestamps = useMemo(
    () => [...highlights, ...notes, ...reflections, ...insights].map(item => item.savedAt),
    [highlights, notes, reflections, insights],
  );
  const streakDetails = useStreakDetails(activityTimestamps);
  const streak = streakDetails.current;
  const [streakOpen, setStreakOpen] = useState(false);

  // Push the day-log to the cloud once a new active day is recorded (signed-in
  // accounts only — guests stay local). The set-union sync then carries the
  // streak to any device the account signs into.
  useEffect(() => {
    if (isSignedIn && user) scheduleUserDataSync(user.id);
  }, [isSignedIn, user, streakDetails.total]);

  // Worth returning to: a saved highlight resurfaced to revisit, rotated by day
  // so a different one comes back each day; a brand-new reader gets the curated
  // opener for their first need. Shared with the daily notification (see
  // lib/notifications/dailyContent) so the card and the morning ping match.
  // `currentDayKey` re-renders on a warm resume or midnight rollover, so the
  // day-rotated verse (and its match to the morning notification) can't freeze
  // while the app stays resident. The date fed to the rotation is derived from
  // the key itself — noon of the local day, the same anchor computeLongest uses
  // — so the verse is pinned to exactly that day, not a separately-sampled clock.
  const currentDayKey = useCurrentDayKey();

  // The one-time "Selah on your Home Screen" card (iOS). Counts days of use from
  // the same record as the streak pill.
  const widgetIntro = useWidgetIntro(streakDetails.activeDays, currentDayKey);
  const [widgetGuideOpen, setWidgetGuideOpen] = useState(false);

  const returnVerse = useMemo<ReturnVerse | null>(() => {
    if (profileLoading) return null; // avoid a flash of the default before the need resolves
    const today = new Date(`${currentDayKey}T12:00:00`);
    return pickReturnVerse(highlights, profile?.needs?.[0], 0, today);
  }, [highlights, profile, profileLoading, currentDayKey]);

  // Whether today's verse is one the reader actually saved or a curated opener.
  // With sparse saves the two are interleaved day-by-day (see pickReturnVerse), so
  // this is a per-verse check, not just "has the reader saved anything yet".
  const isOwnSave = returnVerse != null && highlights.some(
    h => h.bookId === returnVerse.bookId && h.chapter === returnVerse.chapter && h.verse === returnVerse.verse,
  );
  const isCurated = returnVerse != null && !isOwnSave;

  // The card eyebrow (shared with the iOS widget — see returnVerseEyebrow).
  const eyebrow = returnVerse ? returnVerseEyebrow(returnVerse, highlights) : '';

  // A curated opener follows the app's translation; a saved highlight keeps the
  // exact wording the reader highlighted, so normally only curated verses are
  // re-fetched. The exception: a saved highlight whose text is missing (an empty
  // or legacy save) — fetch that one too, or the card renders a blank quote.
  const devotionalTranslation = !isCurated && isTranslation(returnVerse?.translation)
    ? returnVerse.translation : translation;
  const devotionalKey = JSON.stringify([returnVerse?.bookId, returnVerse?.chapter, returnVerse?.verse, returnVerse?.verseEnd, devotionalTranslation]);
  const { value: devotional, loading: devotionalLoading, error: devotionalError, run: generateReflection } = useKeyedAsyncResult(devotionalKey);
  useEffect(() => { setDevotionalCollapsed(false); }, [devotionalKey]);

  const needsFetch = returnVerse != null && (isCurated || returnVerse.verseText.trim() === '');
  const { text: effectiveVerseText, loading: returnVerseTextLoading } = usePassageTextState(
    needsFetch ? returnVerse : null,
    returnVerse?.verseText ?? '',
    devotionalTranslation,
  );

  // Shown in full, never "…"-truncated: pickReturnVerse only ever returns
  // single verses (multi-verse saves are filtered out there), so the quote
  // stays card-sized on its own.
  const returnQuote = useMemo(
    () => effectiveVerseText.trim().replace(/\s+/g, ' '),
    [effectiveVerseText],
  );

  // ── Entrance choreography — one pass, no loops ─────────────────────────────
  // The auth veil already supplies the transition into Home. Keep the content
  // fully settled beneath it instead of running a second entrance animation
  // that can become visible during the veil's cross-fade.
  const shouldAnimateEntrance = !entrancePlayed && !authHandoff;
  const initial = shouldAnimateEntrance ? 0 : 1;
  const a0 = useSharedValue(initial); // greeting
  const a2 = useSharedValue(initial); // reply card
  const a4 = useSharedValue(initial); // thread

  useEffect(() => {
    if (entrancePlayed) return;
    entrancePlayed = true;
    if (!shouldAnimateEntrance) return;
    a0.value = withTiming(1, { duration: 500, easing: EASE });
    a2.value = withDelay(120, withTiming(1, { duration: 550, easing: EASE }));
    a4.value = withDelay(220, withTiming(1, { duration: 550, easing: EASE }));
  }, [a0, a2, a4, shouldAnimateEntrance]);

  const headerStyle = useAnimatedStyle(() => ({
    opacity: a0.value,
    transform: [{ translateY: (1 - a0.value) * 8 }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: a2.value,
    transform: [{ translateY: (1 - a2.value) * 12 }],
  }));
  const threadStyle = useAnimatedStyle(() => ({
    opacity: a4.value,
    transform: [{ translateY: (1 - a4.value) * 10 }],
  }));

  // Keep the auth veil above the route replacement until Home has committed
  // with its primed profile, journey, and translated return verse. Two painted
  // frames make the reveal a true cross-fade into stable content, never a peek
  // at loading placeholders or fallback Scripture that changes after reveal.
  useEffect(() => {
    if (!authHandoff || profileLoading || journeyLoading || returnVerseTextLoading) return;

    let cancelled = false;
    let firstFrame: number | undefined;
    let secondFrame: number | undefined;
    const interaction = InteractionManager.runAfterInteractions(() => {
      firstFrame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(() => {
          if (!cancelled) completeAuthHandoff();
        });
      });
    });

    return () => {
      cancelled = true;
      interaction.cancel();
      if (firstFrame !== undefined) cancelAnimationFrame(firstFrame);
      if (secondFrame !== undefined) cancelAnimationFrame(secondFrame);
    };
  }, [
    authHandoff,
    completeAuthHandoff,
    journeyLoading,
    profileLoading,
    returnVerseTextLoading,
  ]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    }, []),
  );

  // Warm every day's chapter as soon as the active plan is known — before the
  // reader taps in — so opening any day reads instantly instead of fetching.
  useEffect(() => {
    if (!journey) return;
    prefetchChapters(
      journey.days.map(d => ({ bookId: d.bookId, chapter: d.chapter })),
      translation,
    );
  }, [journey, translation]);

  function openStats() {
    Haptics.selectionAsync();
    setStreakOpen(true);
  }

  function openAccount() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/account');
  }

  function openPath() {
    if (!claimNavigation()) return;
    router.push('/journey/path');
  }

  function openJourneyDay(dayIndex: number) {
    if (!claimNavigation()) return;
    router.push(`/journey/${dayIndex}`);
  }

  // Begin the suggested next journey straight from the card: a starter becomes
  // the active plan and opens on Day 1; the custom path goes to the composer
  // (or the sign-in gate for guests, matching journey/new).
  async function beginSuggested(suggestion: NextJourneySuggestion) {
    if (suggestion.kind === 'starter') {
      try {
        if (firstReading?.phase === 'ready' && firstReading.starterKey === suggestion.starter.key) {
          const route = await openFirstReading(user?.id ?? null, isSignedIn, true);
          await primeJourneySnapshot();
          router.push(route as never);
          return;
        }
        await startStarter(suggestion.starter.key);
        router.push('/journey/0');
      } catch {
        Alert.alert('Could not start that journey', 'Please try again.');
      }
    } else if (user) {
      router.push('/journey/custom');
    } else {
      exitGuest();
    }
  }

  function openPlace(place: { bookId: string; chapter: number; verse?: number; verseEnd?: number }) {
    Haptics.selectionAsync();
    if (place.verse != null) setVerseTarget(place.verse, place.verseEnd);
    setLastRead({ bookId: place.bookId, chapter: place.chapter });
    router.navigate('/(tabs)/bible');
  }

  async function reflectOnVerse() {
    if (!returnVerse || devotionalLoading) return;
    // Already written once — just bring the minimized reflection back, no new call.
    if (devotional) {
      Haptics.selectionAsync();
      setDevotionalCollapsed(false);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const ref = `${returnVerse.bookName} ${returnVerse.chapter}:${returnVerse.verse}`;
    const generated = await generateReflection(() => generateDevotional(
      effectiveVerseText,
      ref,
      {
        bookId: returnVerse.bookId,
        chapter: returnVerse.chapter,
        verseStart: returnVerse.verse,
        verseEnd: returnVerse.verseEnd ?? returnVerse.verse,
      },
      devotionalTranslation,
    ), 'Could not write a devotional right now. Please try again.');
    if (generated) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  const backdrop = scheme === 'dark' ? (
    <LinearGradient
      colors={['#171513', '#151312', '#121110']}
      locations={[0, 0.46, 1]}
      style={StyleSheet.absoluteFillObject}
    />
  ) : (
    <>
      <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.overlay }]} />
    </>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: p.bg }]}
    >
      {/* ── The table: watercolor parchment, one thin calming wash ── */}
      {backdrop}
      {/* Floor gradient — seats the lower content and the tab bar. */}
      <LinearGradient colors={p.floor} style={styles.floor} pointerEvents="none" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 120 }]}
      >
        {/* ── 1 · Greeting (bare type) + streak satellite ── */}
        <Animated.View style={[styles.header, headerStyle]}>
          <View style={styles.headerCopy}>
            <Text style={[styles.greetingLine, { color: p.ink3 }]} numberOfLines={1}>
              {getGreeting()}, <Text style={[styles.greetingName, { color: p.ink }]}>{firstName}</Text>
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={openStats}
              hitSlop={8}
              style={({ pressed }) => [
                styles.streakPill,
                {
                  backgroundColor: p.card,
                  borderColor: p.cardBorder,
                  shadowColor: p.shadow,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Ionicons name="flame" size={13} color={p.accent} style={styles.streakGlyph} />
              <Text style={[styles.streakCount, { color: p.ink2 }]}>{streak}</Text>
            </Pressable>
            <Pressable
              onPress={openAccount}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Account"
              style={({ pressed }) => [
                styles.avatarBtn,
                {
                  backgroundColor: p.card,
                  borderColor: p.cardBorder,
                  shadowColor: p.shadow,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.avatarInitial, { color: p.ink }]}>
                {firstName.charAt(0).toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* ── 2 · The journey: the screen's star. A personalized reading plan on
             a deep ink "fine edition" card — crisp bone serif, one gilt accent,
             the one bold object on the page. ── */}
        <Animated.View style={cardStyle}>
          <JourneyCard
            active={journey}
            hasHistory={journeyHistory.length > 0}
            loading={journeyLoading}
            suggestion={nextSuggestion}
            onContinue={openJourneyDay}
            onOpenCreate={() => { router.push('/journey/new'); }}
            onBeginSuggested={beginSuggested}
            onOpenPath={isBookJourney(journey) ? openPath : undefined}
          />
        </Animated.View>

        {/* ── The widgets, announced once — right under the journey, gone for
             good once closed, walked through, or a widget is added. It is
             decided a beat after Home paints (storage + installed widgets), so
             it fades in rather than popping. ── */}
        {widgetIntro.visible && (
          <Animated.View entering={FadeIn.duration(260)} exiting={FadeOut.duration(180)}>
            <Animated.View style={[styles.station, threadStyle]}>
              <WidgetIntroCard
                colors={p}
                onShowMe={() => { widgetIntro.opened(); setWidgetGuideOpen(true); }}
                onClose={() => widgetIntro.finish('close')}
              />
            </Animated.View>
          </Animated.View>
        )}

        {/* ── 3 · Return — a saved highlight resurfaced, with a short devotional
             written on it. The thread tapers out below the last card. ── */}
        {returnVerse && (
          <Animated.View style={[styles.station, threadStyle]}>
            <View style={[styles.threadCard, { backgroundColor: p.rowFill, borderColor: p.cardBorder, shadowColor: p.shadow }]}>
              <View style={styles.threadHead}>
                <View style={styles.cardEyebrowRow}>
                  <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
                  <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>
                    {eyebrow}
                  </Text>
                </View>
                {devotional && !devotionalCollapsed && (
                  <Pressable
                    onPress={() => { Haptics.selectionAsync(); setDevotionalCollapsed(true); }}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Minimize reflection"
                    style={({ pressed }) => [styles.threadClose, { opacity: pressed ? 0.5 : 1 }]}
                  >
                    <Text style={[styles.threadCloseGlyph, { color: p.ink3 }]}>×</Text>
                  </Pressable>
                )}
              </View>
              {returnQuote !== '' && (
                <WrapText text={quoteVerse(returnQuote)} style={[styles.threadQuote, { color: p.ink }]} />
              )}
              <Text style={[styles.threadAttr, { color: p.ink4 }]}>
                {`${returnVerse.bookName} ${returnVerse.chapter}:${returnVerse.verse}${returnVerse.verseEnd && returnVerse.verseEnd > returnVerse.verse ? `-${returnVerse.verseEnd}` : ''}`.toUpperCase()}
              </Text>

              {devotional && !devotionalCollapsed ? (
                <>
                  <View style={[styles.threadDivider, { backgroundColor: p.divider }]} />
                  <WrapText text={devotional} style={[styles.devotionalText, { color: p.ink2 }]} />
                  <Pressable onPress={() => openPlace(returnVerse)} hitSlop={8} style={styles.prayerAgain}>
                    <Text style={[styles.prayerAgainText, { color: p.accent }]}>
                      Open {returnVerse.bookName} {returnVerse.chapter} &rarr;
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable
                    onPress={reflectOnVerse}
                    disabled={devotionalLoading}
                    style={({ pressed }) => [
                      styles.threadCta,
                      { backgroundColor: p.accentTint, borderColor: p.accentBorder, opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    {devotionalLoading ? (
                      <SelahSpinner size={20} color={p.accent} />
                    ) : (
                      <>
                        <Text style={[styles.threadCtaText, { color: p.accent }]}>Reflect on this</Text>
                        <Text style={[styles.threadCtaArrow, { color: p.accent }]}>&rarr;</Text>
                      </>
                    )}
                  </Pressable>
                  {devotionalError && <WrapText text={devotionalError} style={[styles.prayerError, { color: p.accent }]} />}
                </>
              )}
            </View>
          </Animated.View>
        )}

        {/* ── 4 · Bring it to scripture — tap a feeling, get one fitting verse,
             a quiet line of why, and the option to read it or pray with it. ── */}
        <Animated.View style={[styles.station, threadStyle]}>
          <FeelingCard colors={p} onReadInFull={(passage) => openPlace(passage)} />
        </Animated.View>
      </ScrollView>
      <StatusBarShield background={backdrop} />

      {/* The streak detail sheet — the kept-rhythm record behind the home pill. */}
      <StreakModal
        visible={streakOpen}
        onClose={() => setStreakOpen(false)}
        details={streakDetails}
      />

      <WidgetGuideModal
        visible={widgetGuideOpen}
        onClose={() => { setWidgetGuideOpen(false); widgetIntro.finish('guide'); }}
      />

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  floor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 300,
  },
  content: {
    // No shared horizontal padding — each module sets its own margin so the
    // plate can break the 24pt column and assert itself as THE object.
  },

  // 1 · Greeting + streak
  header: {
    marginHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerCopy: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  avatarInitial: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
    marginTop: -1,
  },
  greetingLine: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  greetingName: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingHorizontal: 13,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  streakGlyph: {
    marginTop: -1,
  },
  streakCount: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    includeFontPadding: false,
  },

  // 2 · The reply card
  cardZone: {
    marginTop: 24,
    marginHorizontal: 24,
  },
  threadHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  threadClose: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
    marginTop: -4,
  },
  threadCloseGlyph: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 24,
    lineHeight: 26,
    includeFontPadding: false,
  },
  cardEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  cardTick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  cardEyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.4,
  },
  prayerAgain: {
    alignSelf: 'flex-start',
    marginTop: 14,
  },
  prayerAgainText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 14,
    letterSpacing: 0.2,
  },
  prayerError: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
  },

  // 3 · Still with you — same card family as the reply card
  threadZone: {
    marginTop: 24,
    marginHorizontal: 24,
  },
  threadCard: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 0,
  },
  threadQuote: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18,
    lineHeight: 27,
    marginTop: 13,
  },
  threadAttr: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 1.8,
    marginTop: 9,
  },
  threadDivider: {
    height: 1,
    marginTop: 16,
  },
  devotionalText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 27,
    marginTop: 14,
  },
  threadCta: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 16,
  },
  threadCtaText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  threadCtaArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    includeFontPadding: false,
  },

  // Quieter cards below the hero, same family, clean vertical rhythm.
  station: {
    marginTop: 14,
    marginHorizontal: 24,
  },
});
