import { useFirstReading, writeFirstReading } from '@/lib/firstReading';
import { useJourneyPosition } from '@/lib/useJourneyPosition';
import { useAuth } from '@/lib/AuthContext';
import { useNotificationPrime } from '@/lib/notifications/NotificationPrimeProvider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setPersonProperties, track } from '@/lib/analytics';
import { takeDayOpenSource } from '@/lib/journey/dayOpenSource';
import { Colors } from '@/constants/Colors';
import {
  BackHandler,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ChapterUnavailableError, PassageUnavailableError, fetchPassageVerses, getCachedPassageVerses, prefetchChapters } from '@/lib/bibleApi';
import { explainBiblePassage } from '@/lib/bibleExplain';
import { queueReviewAsk } from '@/lib/reviewPrompt';
import { useStreakDetails } from '@/lib/useStreak';
import { streakAfterReadingToday } from '@/lib/streak';
import { quizAfterDay, sealMoment } from '@/lib/journey/sealMoment';
import { saveDayExplanationDetached, useJourney } from '@/lib/useJourney';
import { captureLocalDataOwner } from '@/lib/localDataScope';
import { claimNavigation } from '@/lib/navigationGuard';
import { useTranslation } from '@/lib/useTranslation';
import WrapText from '@/components/WrapText';
import { dayReference, editionProp, markEdition, passageReadKey, type Journey, type JourneyDay, type JourneyDayTarget, type JourneyReading } from '@/lib/journey/types';
import { consumeJourneyReadingResult, setJourneyReading } from '@/lib/journeyReading';
import { NativeTabBar } from '@/modules/liquid-glass';
import { GuestLimitError, type ScriptureSourcePayload } from '@/lib/openRouterProxy';
import BookDayReading from '@/components/journey/BookDayReading';
import { setAskQuestion } from '@/lib/askTarget';
import { readReadLater } from '@/lib/notifications/readLaterStore';
import { bookFinishedLine, isBookJourney } from '@/constants/StarterJourneys';
import { DETOURS } from '@/constants/bookJourneys/detours';
import type { DetourContent } from '@/constants/bookJourneys/specials';
import { readRoadStops, useRoadStops, type RoadStops } from '@/lib/journey/roadStops';
import { useRoadStopActions } from '@/lib/journey/useRoadStopActions';

// ─────────────────────────────────────────────────────────────────────────────
// By Lamplight.
//
// "Your word is a lamp to my feet, a light to my path." (Ps 119:105). Opening a
// day is a hushed, focused reading moment — the Scripture is the light. Dark
// mode is a candlelit sanctuary (bone on near-black); light mode is the same
// room at dawn (deep espresso ink on warm paper). Both stay warm and
// high-contrast so the reading reads crisp and premium. Gilt carries every
// editorial mark; one warm terracotta band closes the day. (A breathing lamp
// glow once sat at the top — removed Sep 2026: invisible at ~1/255 of change
// yet redrawn every frame, even under the passage reader.)
// ─────────────────────────────────────────────────────────────────────────────
const EASE = Easing.out(Easing.cubic);

// The completed pill carries the date the day was actually read — the journey's
// only calendar: completion history, never a schedule to fall behind on.
function completedLabel(completedAt?: number): string {
  if (!completedAt) return 'COMPLETED';
  const when = new Date(completedAt);
  const now = new Date();
  const today =
    when.getFullYear() === now.getFullYear() &&
    when.getMonth() === now.getMonth() &&
    when.getDate() === now.getDate();
  if (today) return 'COMPLETED TODAY';
  return `COMPLETED · ${when
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .toUpperCase()}`;
}

// A detour from the reading path (/journey/detour?key=mark:4:detour) opens on
// this same screen as a book day: its intro, its READ rows (Jonah 1, Jonah 2),
// its wrap-up. Only where it is kept differs: its ticks and its Done live in
// the road-stops store, never on the journey, so it never costs a reading day.
function detourAsDay(detour: DetourContent, stops: RoadStops): JourneyDay {
  const [first, ...rest] = detour.passages;
  const marksFor = (chapter: number) =>
    detour.marks.filter(m => m.chapter === chapter).map(({ verse, phrase, note }) => ({ verse, phrase, note }));
  return {
    index: 0,
    theme: detour.title,
    bookId: first.bookId,
    bookName: first.bookName,
    chapter: first.chapter,
    verseStart: first.verseStart,
    verseEnd: first.verseEnd,
    completed: stops.done[detour.key] != null,
    completedAt: stops.done[detour.key],
    hook: detour.hook,
    intro: detour.intro,
    explanation: detour.explanation,
    marks: marksFor(first.chapter),
    readings: rest.map(r => ({ ...r, marks: marksFor(r.chapter) })),
    readDone: stops.read[detour.key] ?? [],
  };
}

// The day index: every day is a serif numeral you can read and tap. The current
// day is lit gilt and underlined; days behind are dim gilt, days ahead faint.

type Pal = {
  bg: readonly [string, string, string];
  bgFlat: string;
  card: string;
  lampCore: string;
  bone: string;
  bone2: string;
  bone3: string;
  bone4: string;
  gilt: string;
  giltDim: string;
  giltSoft: string;
  giltLine: string;
  hairline: string;
  field: string;
  fieldBorder: string;
  placeholder: string;
  accentGrad: readonly [string, string, string];
  accentTopEdge: string;
  accentSoft: string;
  accentBorder: string;
  onAccent: string;
  actionShadow: string;
  nodeRing: string;
  statusBar: 'light' | 'dark';
};

const palette: Record<'light' | 'dark', Pal> = {
  light: {
    bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'],
    bgFlat: '#FBF5EC',
    card: '#FFFCF6',
    // morning light washing over the opening
    lampCore: '#F2C277',
    // ink set — deep and warm for real contrast on paper
    bone: '#2A1B10',
    bone2: '#5A4632',
    bone3: '#8A7156',
    bone4: '#B6A088',
    // gilt — bronze-gold that reads crisply on light
    gilt: Colors.light.journeyGilt,
    giltDim: '#9A6230',
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    giltLine: 'rgba(168, 102, 42, 0.26)',
    hairline: 'rgba(74, 52, 32, 0.12)',
    field: 'rgba(168, 102, 42, 0.07)',
    fieldBorder: 'rgba(168, 102, 42, 0.24)',
    placeholder: '#A8927A',
    accentGrad: ['#D8814A', '#C56A30', '#AC551E'],
    accentTopEdge: 'rgba(255, 232, 204, 0.55)',
    accentSoft: 'rgba(168, 102, 42, 0.10)',
    accentBorder: 'rgba(168, 102, 42, 0.32)',
    onAccent: '#FFF7EE',
    actionShadow: '#9A4E1C',
    nodeRing: '#F7EDDC',
    statusBar: 'dark',
  },
  dark: {
    bg: ['#171513', '#141210', '#111010'],
    bgFlat: '#131211',
    card: '#252321',
    lampCore: '#E8A75C',
    bone: '#F7F2E8',
    bone2: '#E4DDD0',
    bone3: '#C2BAAA',
    bone4: '#A59C8E',
    gilt: Colors.dark.journeyGilt,
    giltDim: '#B68C4E',
    giltSoft: 'rgba(224, 178, 110, 0.42)',
    giltLine: 'rgba(224, 178, 110, 0.22)',
    hairline: 'rgba(242, 235, 221, 0.18)',
    field: 'rgba(242, 235, 221, 0.06)',
    fieldBorder: 'rgba(224, 178, 110, 0.22)',
    placeholder: '#8F867A',
    accentGrad: ['#E5AC72', '#D6935C', '#BC7844'],
    accentTopEdge: 'rgba(255, 228, 196, 0.5)',
    accentSoft: 'rgba(224, 178, 110, 0.10)',
    accentBorder: 'rgba(224, 178, 110, 0.34)',
    onAccent: '#1D1206',
    actionShadow: '#6E3F18',
    nodeRing: '#120D08',
    statusBar: 'light',
  },
};

type Verse = { verse: number; text: string };

// The day picker's rows as [from, to) index pairs: one row for a short plan,
// rows of PICKER_ROW for a long one (a book read a chapter a day).
const PICKER_ONE_ROW_MAX = 10;
const PICKER_ROW = 8;
function pickerRows(count: number): [number, number][] {
  if (count <= PICKER_ONE_ROW_MAX) return [[0, count]];
  const rows: [number, number][] = [];
  for (let from = 0; from < count; from += PICKER_ROW) rows.push([from, Math.min(count, from + PICKER_ROW)]);
  return rows;
}

// Line-1 room for the overlaid drop cap comes from real Newsreader glyph metrics
// (lib/dropCapReserve) — NOT from a runtime onLayout measurement, which on this
// RN New-Arch build mis-measures custom-font text and made the cap jump around
// (too far / overlapping / "fixing itself").

export default function JourneyDayScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const { firstReading } = useFirstReading();
  const { authHandoff, completeAuthHandoff, user, isSignedIn } = useAuth();
  function leaveReading() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }
  const triggerNotificationPrime = useNotificationPrime();
  const params = useLocalSearchParams<{ day: string; key?: string }>();
  const detourKey = params.day === 'detour' && params.key ? params.key : null;
  const detour = detourKey ? DETOURS[detourKey] ?? null : null;
  const { stops: roadStops } = useRoadStops();
  const streak = useStreakDetails();
  const { markDone: markStopDone, markPassageRead: markStopPassageRead } = useRoadStopActions();
  // The day thread switches days IN PLACE — the content updates on this same
  // page rather than pushing a new screen. The route param only decides which
  // day we open on.
  const [dayIndex, setDayIndex] = useState(() => Number(params.day));
  useEffect(() => {
    setDayIndex(Number(params.day));
  }, [params.day]);

  const { active, history, loading: journeyLoading, markDayComplete, setDayExplanation, markDayPassageRead } = useJourney();
  // The journey as it looked when the seal was struck. markDayComplete persists
  // IMMEDIATELY on tap (an app killed or crashing during the 1.6–2.6s ceremony
  // must never lose the completion), but on the graduating day that write nulls
  // `active` — rendering from this frozen copy is what keeps the screen from
  // swapping to its "day isn't available" branch mid-seal.
  const [sealedJourney, setSealedJourney] = useState<Journey | null>(null);
  // Translation is app-wide: the passage, explanation, and reflection all read
  // in the reader's current translation, not a snapshot from journey creation.
  const [translation] = useTranslation();

  const journey = sealedJourney ?? active;
  const detourDay = useMemo(() => (detour ? detourAsDay(detour, roadStops) : null), [detour, roadStops]);
  const day: JourneyDay | undefined = detourKey ? detourDay ?? undefined : journey?.days[dayIndex];
  // A book journey (one chapter a day, in order) sets the chapter on the page
  // between the guide's intro and wrap-up; topical plans keep the devotional +
  // passage rows below. A detour reads like a book day.
  const bookDay = detourKey != null || isBookJourney(journey);
  const isFirstReadingDay = firstReading?.phase === 'reading' && firstReading.journeyId === journey?.id && dayIndex === 0;

  // Analytics: one "opened" per day shown, and the clock for seconds_on_day.
  // The source is 'picker' when the day picker switched days in place, else
  // the hand-off the navigating screen noted (dayOpenSource.ts).
  const pickerOpen = useRef(false);
  const openedAt = useRef(Date.now());
  const lastOpened = useRef<string | null>(null);
  useEffect(() => {
    if (detourKey) {
      if (lastOpened.current === detourKey || !detour) return;
      lastOpened.current = detourKey;
      // From the saved copy: the hook state can still be empty on a cold open.
      void readRoadStops()
        .then(saved => track('road_detour_opened', { stop_key: detourKey, completed: !!saved.done[detourKey] }))
        .catch(() => {});
      return;
    }
    if (!journey || !day) return;
    const openKey = `${journey.id}:${dayIndex}`;
    if (lastOpened.current === openKey) return;
    lastOpened.current = openKey;
    openedAt.current = Date.now();
    track('journey_day_opened', {
      day_index: dayIndex,
      day_count: journey.days.length,
      journey_type: journey.starterKey ? 'starter' : 'custom',
      starter_key: journey.starterKey ?? null,
      source: pickerOpen.current ? 'picker' : takeDayOpenSource(),
      completed: day.completed,
      ...editionProp(journey),
    });
    const edition = markEdition(journey);
    if (edition) setPersonProperties({ mark_edition: edition });
    pickerOpen.current = false;
    // Only the ids decide a new open; the journey object changes on every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey?.id, dayIndex, detourKey, !!day]);

  // Leaving a day unfinished (back, swipe, another day, or away to Ask) is
  // tracked; leaving Day 1 unfinished also asks, back on Home, whether to save
  // the reader's place with a reminder tonight ("Save your place?", which
  // shares the notification invitation's cap of two). The cleanup reads the
  // latest state through a ref, since it runs as the day goes away.
  const leaveState = useRef({ active, dayIndex, detourKey, sealing: false, trigger: triggerNotificationPrime });
  leaveState.current = { ...leaveState.current, active, dayIndex, detourKey, trigger: triggerNotificationPrime };
  useEffect(() => {
    const openedDay = dayIndex;
    const openedJourneyId = active?.id ?? null;
    return () => {
      const live = leaveState.current;
      if (live.detourKey || live.sealing || !openedJourneyId) return;
      const plan = live.active;
      if (!plan || plan.id !== openedJourneyId) return;
      const left = plan.days[openedDay];
      if (!left || left.completed) return;
      track('journey_day_left', {
        day_index: openedDay,
        starter_key: plan.starterKey ?? null,
        seconds_on_day: Math.min(3600, Math.round((Date.now() - openedAt.current) / 1000)),
        ...editionProp(plan),
      });
      if (openedDay !== 0) return;
      const trigger = live.trigger;
      // Already asked for a reminder from Home's "No time now?" link: done.
      void readReadLater().then(later => {
        if (later && later.journeyId === plan.id && later.dayIndex === 0 && later.at > Date.now()) return;
        trigger('day_one_left');
      }).catch(() => {});
    };
    // Keyed by the day on screen; everything else is read live at leave time.
  }, [active?.id, dayIndex]);

  function askAboutDay(question: string) {
    if (!journey || !claimNavigation()) return;
    track('journey_ask_tapped', { day_index: dayIndex, starter_key: journey.starterKey ?? null, ...editionProp(journey) });
    setAskQuestion(question);
    router.navigate('/(tabs)/ask');
  }
  useEffect(() => {
    if (!authHandoff || journeyLoading) return;
    let second: number | undefined;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(completeAuthHandoff); });
    return () => { cancelAnimationFrame(first); if (second !== undefined) cancelAnimationFrame(second); };
  }, [authHandoff, journeyLoading, completeAuthHandoff]);

  // The passage the day on screen points to. Verses are tagged with this key so a
  // day switch — which moves `day` one render ahead of the fetch that refills the
  // verses — can never leave the previous day's text on screen, nor (the real bug)
  // feed it to the auto-generated explanation, which made every day read like a
  // rewrite of day 1.
  const passageKey = day
    ? `${day.bookId}|${day.chapter}|${day.verseStart}|${day.verseEnd ?? ''}|${translation}`
    : '';

  // Seed from the prefetch cache so a warmed day renders with no loading flash.
  const [loaded, setLoaded] = useState<{ key: string; verses: Verse[] } | null>(() => {
    if (!day) return null;
    const cached = getCachedPassageVerses(day.bookId, day.chapter, day.verseStart, day.verseEnd, translation);
    return cached ? { key: passageKey, verses: cached } : null;
  });

  // Day (or translation) changed: adopt the new passage from cache during render
  // so there's still no loading flash, or drop the stale verses so nothing reads
  // them until the fetch below lands. This has to happen in render, not an effect —
  // an effect runs after the explanation has already fired against the old text.
  if (day && loaded?.key !== passageKey) {
    const cached = getCachedPassageVerses(day.bookId, day.chapter, day.verseStart, day.verseEnd, translation);
    if (cached) setLoaded({ key: passageKey, verses: cached });
    else if (loaded) setLoaded(null);
  }

  const verses = loaded?.key === passageKey ? loaded.verses : null;

  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  // The passage text is the AI's only input. Starter days carry their own
  // devotional, but a custom day whose passage fails to download would
  // otherwise sit blank forever: nothing loading, nothing to retry.
  const [passageFailure, setPassageFailure] = useState<{ key: string; message: string } | null>(null);
  const passageError = passageFailure?.key === passageKey ? passageFailure.message : null;
  const [passageAttempt, setPassageAttempt] = useState(0);
  // A finished explanation parks here while the fill-ring sweeps closed; the
  // ring's onDone (or a day/translation switch) applies it to the plan. The seq
  // guards the in-flight request against those switches — this screen swaps days
  // in place rather than remounting.
  const [explainDone, setExplainDone] = useState(false);
  const pendingExplanationRef = useRef<{ target: JourneyDayTarget; text: string } | null>(null);
  // Leaving mid-generation must not throw the finished devotional away (it was
  // already billed): an in-flight result, or one still waiting for the ring to
  // close, is saved through the detached path once this screen is gone.
  const mountedRef = useRef(true);
  const detachedSaveRef = useRef<{ owner: () => boolean; userId: string | null; isSignedIn: boolean } | null>(null);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const pending = pendingExplanationRef.current;
      const ctx = detachedSaveRef.current;
      pendingExplanationRef.current = null;
      if (pending && ctx) void saveDayExplanationDetached(pending.target, pending.text, ctx).catch(() => {});
    };
  }, []);
  const explainSeqRef = useRef(0);

  // Name what is actually on screen: when the current translation lacks some
  // of the planned verses (different numbering), the loaded range is narrower
  // than the plan's, and the label — also the AI's reference — must say so.
  const reference = useMemo(() => {
    if (!day) return '';
    if (!verses || verses.length === 0) return dayReference(day);
    const first = verses[0].verse;
    const last = verses[verses.length - 1].verse;
    const plannedEnd = day.verseEnd ?? last;
    if (first === day.verseStart && last === plannedEnd) return dayReference(day);
    return dayReference({ ...day, verseStart: first, verseEnd: last });
  }, [day, verses]);
  const scriptureSource = useMemo<ScriptureSourcePayload | undefined>(() => day
    ? {
        bookId: day.bookId,
        chapter: day.chapter,
        verseStart: day.verseStart,
        verseEnd: day.verseEnd,
      }
    : undefined,
  [day]);
  const passageText = useMemo(
    () => (verses ? verses.map(v => `${v.verse}. ${v.text.trim()}`).join('\n') : ''),
    [verses],
  );

  // Focused reading — hide the tab bar while inside a day. Re-hides on every
  // focus (not just mount) so returning from a pushed screen (e.g. /journey/new)
  // keeps the bar hidden; the tab screens restore it when you leave the flow.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
      // Back from the reader with a finished passage: tick its row.
      const result = consumeJourneyReadingResult();
      if (result && detourKey && result.journeyId === `detour:${detourKey}`) {
        void markStopPassageRead(detourKey, result.passageKey).catch(() => {});
        return;
      }
      if (result && result.journeyId === journey?.id && result.dayIndex === dayIndex && markDayPassageRead(result)) {
        track('journey_passage_read', { day_index: dayIndex, extra: !!day && result.passageKey !== passageReadKey(day) });
      }
    }, [day, journey?.id, dayIndex, markDayPassageRead, detourKey, markStopPassageRead]),
  );

  // The page settles in: a gentle one-pass rise. Replays per day so moving along
  // the thread reads like turning to the next leaf.
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = 0;
    enter.value = withTiming(1, { duration: 460, easing: EASE });
  }, [dayIndex, enter]);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 14 }],
  }));

  // The day index lives in a button; tapping it drops a small picker. `menu`
  // (0=closed, 1=open) drives the card's fade/slide, the backdrop, and the
  // chevron flip.
  const [dayMenuOpen, setDayMenuOpen] = useState(false);
  const menu = useSharedValue(0);
  const menuCardStyle = useAnimatedStyle(() => ({ opacity: menu.value, transform: [{ translateY: (1 - menu.value) * -10 }] }));
  const menuBackdropStyle = useAnimatedStyle(() => ({ opacity: menu.value }));
  const dayChevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${menu.value * 180}deg` }] }));

  // The completion seal — when the day is closed, the screen dims to candlelight
  // and a gilt seal of light is struck: a glow swells, the disc springs in, two
  // rings ripple outward, "Day complete" rises, then the whole moment fades and
  // we slip back to the journey.
  const [completing, setCompleting] = useState(false);
  // Timers armed by the completion seal (see complete()). Held in a ref and
  // cleared on unmount so leaving mid-animation cancels the pending
  // router.back(). The seal overlay blocks the on-screen back button, but the
  // iOS edge-swipe-back gesture still pops the screen — without this, the timer
  // then fires its own router.back() and pops a SECOND screen, stranding the
  // user somewhere unexpected. (The completion itself is already saved by then.)
  const sealTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => {
    sealTimers.current.forEach(clearTimeout);
    sealTimers.current = [];
  }, []);
  const scrimV = useSharedValue(0);
  const glowV = useSharedValue(0);
  const sealV = useSharedValue(0);
  const ring1V = useSharedValue(0);
  const ring2V = useSharedValue(0);
  const sealTextV = useSharedValue(0);
  // When sealing this day finishes the whole journey, the same moment reads
  // "Journey complete" with the plan's name and holds a beat longer — pure
  // satisfaction, no chrome. The hand-off to what's next lives on Home (the
  // journey card suggests the next plan once no journey is active).
  const [completingJourney, setCompletingJourney] = useState(false);
  // The seal's reward line: the streak ticking up by one (from → to) and, on
  // a near goal, a small milestone beneath it.
  const [sealReward, setSealReward] = useState<{ from: number; to: number; milestone: string | null } | null>(null);
  const [streakShown, setStreakShown] = useState(0);
  const streakBumpV = useSharedValue(1);
  const streakBumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: streakBumpV.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrimV.value }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.2 + glowV.value * 0.7, transform: [{ scale: 0.5 + glowV.value * 0.8 }] }));
  const sealStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, sealV.value * 2.4), transform: [{ scale: sealV.value }] }));
  const ring1Style = useAnimatedStyle(() => ({ opacity: (1 - ring1V.value) * 0.5, transform: [{ scale: 1 + ring1V.value * 1.9 }] }));
  const ring2Style = useAnimatedStyle(() => ({ opacity: (1 - ring2V.value) * 0.36, transform: [{ scale: 1 + ring2V.value * 2.6 }] }));
  const sealTextStyle = useAnimatedStyle(() => ({ opacity: sealTextV.value, transform: [{ translateY: (1 - sealTextV.value) * 12 }] }));

  // Fetch the chapter and slice the focused passage when it wasn't already warmed
  // by a prefetch (the cached case is adopted during render, above). The result is
  // tagged with this day's passageKey so a fetch that lands after the reader has
  // already moved on is ignored by the `verses` derivation.
  const errorResetKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!day || !journey) return;
    // Reset errors only when the passage itself changed. This effect also
    // re-runs when an unrelated journey write (prayer, reflection) replaces the
    // journey object — clearing explainError then would silently erase a failed
    // explanation's "Try again" without scheduling a retry (the auto-run effect
    // keys on day.explanation, which that write didn't touch).
    if (errorResetKeyRef.current !== passageKey) {
      errorResetKeyRef.current = passageKey;
      setExplainError(null);
      setPassageFailure(null);
    }
    if (getCachedPassageVerses(day.bookId, day.chapter, day.verseStart, day.verseEnd, translation)) return;
    let cancelled = false;
    (async () => {
      try {
        const sliced = await fetchPassageVerses(day.bookId, day.chapter, day.verseStart, day.verseEnd, translation);
        if (cancelled) return;
        setLoaded({ key: passageKey, verses: sliced });
        setPassageFailure(null);
      } catch (error) {
        // The reader fetches for itself when a passage is opened, but a day
        // without a pre-authored devotional needs this text to write one —
        // surface the failure where that devotional would appear, with a retry.
        // A translation that simply lacks these verses is not a connection
        // problem: say so, or the retry loops on the same cached chapter forever.
        if (!cancelled) setPassageFailure({
          key: passageKey,
          message: error instanceof PassageUnavailableError
            ? `${error.message} Change translation in the Bible tab to read it.`
            : error instanceof ChapterUnavailableError
              ? error.message
              : 'Couldn’t load today’s passage. Check your connection and try again.',
        });
      }
    })();
    return () => { cancelled = true; };
  }, [day, journey, translation, passageKey, passageAttempt]);

  const retryPassage = useCallback(() => {
    setPassageFailure(null);
    setPassageAttempt(n => n + 1);
  }, []);

  // Warm every other day's chapter in the background so flipping through the plan
  // is instant. Idempotent — skips chapters already cached.
  useEffect(() => {
    if (!journey) return;
    prefetchChapters(
      journey.days.flatMap(d => [
        { bookId: d.bookId, chapter: d.chapter },
        ...(d.readings ?? []).map(r => ({ bookId: r.bookId, chapter: r.chapter })),
      ]),
      translation,
    );
  }, [journey, translation]);

  const runExplain = useCallback(async () => {
    if (!day || !journey || !passageText || explaining) return;
    const target: JourneyDayTarget = { journeyId: journey.id, dayIndex, passageKey: passageReadKey(day) };
    const seq = (explainSeqRef.current += 1);
    const ctx = { owner: captureLocalDataOwner(), userId: user?.id ?? null, isSignedIn: !!isSignedIn };
    detachedSaveRef.current = ctx;
    setExplainError(null);
    setExplaining(true);
    setExplainDone(false);
    try {
      const text = await explainBiblePassage({
        kind: day.verseEnd == null && day.verseStart <= 1 ? 'chapter' : 'verse',
        reference,
        passageText,
        translation,
        source: scriptureSource,
        style: 'devotional',
        journey: {
          title: journey.title,
          dayNumber: dayIndex + 1,
          dayCount: journey.days.length,
          theme: day.theme,
          hook: day.hook,
          previousTheme: journey.days[dayIndex - 1]?.theme,
          nextHook: journey.days[dayIndex + 1]?.hook,
        },
      });
      if (!mountedRef.current) {
        // Reader left the screen mid-request — save it for their next visit.
        void saveDayExplanationDetached(target, text, ctx).catch(() => {});
        return;
      }
      if (seq !== explainSeqRef.current) {
        // Reader moved on mid-request — persist quietly so this day is ready later.
        setDayExplanation(target, text);
        return;
      }
      // Held back until the ring sweeps shut; its onDone reveals the text.
      pendingExplanationRef.current = { target, text };
      setExplainDone(true);
    } catch (e) {
      if (seq !== explainSeqRef.current) return;
      // GuestLimitError's message is empty (the upsell modal is the one surface
      // that explains it) — but this section auto-opens, so a wordless body here
      // reads as broken. Give it a quiet line; "Try again" works once they've
      // created an account.
      setExplainError(
        e instanceof GuestLimitError
          ? 'The free devotional readings are used up for now.'
          : e instanceof Error && e.message
            ? e.message
            : 'Couldn’t write today’s devotional. Please try again.',
      );
      setExplaining(false);
    }
  }, [day, journey, passageText, explaining, reference, scriptureSource, setDayExplanation, dayIndex, translation, user, isSignedIn]);

  // Day or translation switched while an explanation was mid-handshake: apply a
  // finished-but-unrevealed text and reset the ring state so `explaining` can't
  // strand `true` after its spinner unmounted.
  const explainKey = `${journey?.id ?? ''}|${passageKey}`;
  const prevExplainKeyRef = useRef(explainKey);
  useEffect(() => {
    if (prevExplainKeyRef.current === explainKey) return;
    prevExplainKeyRef.current = explainKey;
    explainSeqRef.current += 1;
    const pending = pendingExplanationRef.current;
    if (pending) {
      pendingExplanationRef.current = null;
      setDayExplanation(pending.target, pending.text);
    }
    setExplaining(false);
    setExplainDone(false);
  }, [explainKey, setDayExplanation]);

  // Generate the explanation automatically the first time the passage is ready.
  useEffect(() => {
    if (day && !day.explanation && passageText && !explaining && !explainError) {
      runExplain();
    }
  }, [passageText, day, explaining, explainError, runExplain]);

  const mainRef = useRef<ScrollView>(null);
  const readingPosition = useJourneyPosition(
    detourKey ? `detour:${detourKey}` : journey ? `${journey.id}:day:${dayIndex}` : null,
    mainRef,
  );
  function goToDay(i: number) {
    closeDayMenu();
    if (i === dayIndex) return;
    Haptics.selectionAsync();
    // The position hook restores this day, or starts it at the top.
    pickerOpen.current = true;
    setDayIndex(i);
  }

  function toggleDayMenu() {
    Haptics.selectionAsync();
    setDayMenuOpen(open => {
      const next = !open;
      menu.value = withTiming(next ? 1 : 0, { duration: 220, easing: EASE });
      return next;
    });
  }

  function closeDayMenu() {
    setDayMenuOpen(false);
    menu.value = withTiming(0, { duration: 200, easing: EASE });
  }

  // Android hardware back closes the open day picker (an overlay, not a Modal,
  // so the OS would otherwise pop the whole day) before leaving the screen.
  // Opened from onboarding's first reading, the day is the ONLY route in the
  // stack — the default back would exit the app, so go Home like the chevron.
  const hardwareBackRef = useRef<() => boolean>(() => false);
  hardwareBackRef.current = () => {
    if (dayMenuOpen) {
      closeDayMenu();
      return true;
    }
    if (router.canGoBack()) return false;
    router.replace('/(tabs)');
    return true;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => hardwareBackRef.current());
    return () => sub.remove();
  }, []);

  // Open a passage in the real Bible reader, in journey-reading mode: the
  // reader shows the passage on its own (its focus range) with a floating
  // Done / exit bar, and Done ticks this row and pops back here. It is PUSHED
  // over this screen (/journey/read shares the Bible tab's component) so the
  // day stays mounted and the return is a plain pop — never a replace to the
  // `(tabs)` route, which rebuilt the tab navigator and re-mounted the day.
  function openInReader(passage: JourneyReading) {
    if ((!journey && !detourKey) || !claimNavigation()) return;
    Haptics.selectionAsync();
    setJourneyReading(detourKey
      ? { journeyId: `detour:${detourKey}`, dayIndex: 0, passage }
      : { journeyId: journey!.id, dayIndex, passage });
    if (!detourKey && day) {
      track('journey_chapter_opened', {
        day_index: dayIndex,
        starter_key: journey!.starterKey ?? null,
        extra: passageReadKey(passage) !== passageReadKey(day),
      });
    }
    router.push('/journey/read');
  }

  // The day's passages, in READ-row order: its own first, then the readings.
  const dayPassages: JourneyReading[] = day
    ? [
        { bookId: day.bookId, bookName: day.bookName, chapter: day.chapter, verseStart: day.verseStart, verseEnd: day.verseEnd, ...(detourKey ? {} : { note: bookDay ? (day.verseEnd != null ? 'Read the passage' : 'Read the chapter') : 'Today’s passage' }), ...(day.marks ? { marks: day.marks } : {}) },
        ...(day.readings ?? []),
      ]
    : [];
  const readDone = day?.readDone ?? [];

  // One READ row: a ring that fills gilt once read, the reference, its note.
  // Opens the passage in the Bible reader; Done there ticks it.
  function renderPassageRow(passage: JourneyReading, last: boolean) {
    const key = passageReadKey(passage);
    const done = readDone.includes(key);
    return (
      <Pressable
        key={key}
        onPress={() => openInReader(passage)}
        style={({ pressed }) => [
          styles.passageRow,
          !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.giltLine },
          { opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <View
          style={[
            styles.readRing,
            { borderColor: done ? p.gilt : p.giltSoft, backgroundColor: done ? p.gilt : 'transparent' },
          ]}
        >
          {done ? <Feather name="check" size={11} color={p.bgFlat} /> : null}
        </View>
        <View style={styles.passageMeta}>
          <Text style={[styles.passageRef, { color: p.bone }]}>{dayReference(passage)}</Text>
          {passage.note ? (
            <WrapText text={passage.note} style={[styles.passageNote, { color: p.bone3 }]} />
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={16} color={p.bone4} />
      </Pressable>
    );
  }

  function startDifferentJourney() {
    Haptics.selectionAsync();
    Alert.alert(
      'Start a different journey?',
      'You can pick another plan or shape your own. This one is paused, not lost: pick it again to carry on where you left off.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Choose new', onPress: () => router.push('/journey/new') },
      ],
    );
  }

  // A detour's Done: kept in the road-stops store, then the same seal, then
  // back to the path it was opened from.
  function completeDetour() {
    if (!day || !detourKey || completing) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (day.completed) {
      leaveReading();
      return;
    }
    setCompleting(true);
    void markStopDone(detourKey).catch(() => {});
    track('road_detour_completed', { stop_key: detourKey });
    scrimV.value = withTiming(1, { duration: 240, easing: EASE });
    glowV.value = withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) });
    sealV.value = withDelay(90, withSpring(1, { damping: 11, stiffness: 150, mass: 0.55 }));
    ring1V.value = withDelay(200, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    ring2V.value = withDelay(360, withTiming(1, { duration: 1050, easing: Easing.out(Easing.cubic) }));
    sealTextV.value = withDelay(340, withTiming(1, { duration: 460, easing: EASE }));
    sealTimers.current.push(setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid), 130));
    sealTimers.current.push(setTimeout(() => router.dismissTo('/(tabs)'), 1600));
  }

  function complete() {
    if (detourKey) {
      completeDetour();
      return;
    }
    if (!day || !journey || completing) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Already sealed — slip back without a second celebration.
    if (day.completed) {
      leaveReading();
      return;
    }
    setCompleting(true);
    leaveState.current.sealing = true;
    if (isFirstReadingDay) {
      if (journey.starterKey) track('onboarding_reading_completed', { starter_key: journey.starterKey });
      // The onboarding hand-off ends here; the seal itself is the ordinary one.
      if (firstReading) void writeFirstReading({ ...firstReading, phase: 'finished' }).catch(() => {});
    }
    // Whether sealing THIS day finishes the whole journey (days can complete out
    // of order via the day picker, so "last index" isn't the test) — the same
    // check markDayComplete uses to graduate.
    const graduates = journey.days.every(d => d.completed || d.index === dayIndex);
    // No journey.title here — a custom journey's title derives from what the
    // user typed, which never leaves the device (see lib/analytics.ts).
    const journeyProps = {
      day_count: journey.days.length,
      journey_type: (journey.starterKey ? 'starter' : 'custom') as 'starter' | 'custom',
      starter_key: journey.starterKey ?? null,
    };
    track('journey_day_completed', {
      day_index: dayIndex,
      ...journeyProps,
      seconds_on_day: Math.min(3600, Math.round((Date.now() - openedAt.current) / 1000)),
      chapter_read: (day.readDone ?? []).includes(passageReadKey(day)),
      ...editionProp(journey),
    });
    if (graduates) {
      track('journey_completed', {
        ...journeyProps,
        days_taken: Math.max(1, Math.ceil((Date.now() - journey.createdAt) / 86_400_000)),
      });
    }
    const daysDone = journey.days.filter(d => d.completed || d.index === dayIndex).length;
    setPersonProperties(graduates
      ? { journey_key: 'none', journey_days_done: 0, journeys_finished: history.length + 1 }
      : { journey_key: journey.starterKey ?? 'custom', journey_days_done: daysDone, journeys_finished: history.length });
    setCompletingJourney(graduates);
    const streakFrom = streak.current;
    const streakTo = streakAfterReadingToday(streak.readDays, streak.today);
    const moment = sealMoment({ journey, dayIndex, graduates, streakFrom, streakTo });
    const quizNext = graduates ? null : quizAfterDay(journey, dayIndex, roadStops.done);
    setSealReward({ from: streakFrom, to: streakTo, milestone: moment.milestone });
    setStreakShown(streakFrom);
    if (streakTo > streakFrom) {
      // The number turns over once the seal has landed, with a small bump.
      sealTimers.current.push(setTimeout(() => {
        setStreakShown(streakTo);
        streakBumpV.value = withSequence(withTiming(1.28, { duration: 160, easing: EASE }), withSpring(1, { damping: 9, stiffness: 180 }));
        Haptics.selectionAsync();
      }, 820));
    }
    // Persist FIRST, ceremony second: leaving early, an app kill, or a crash
    // during the seal may skip the celebration but never the save. The frozen
    // copy set here is what this screen renders from while `active` updates
    // (or nulls, on the graduating day) underneath it.
    setSealedJourney(journey);
    markDayComplete(dayIndex);
    // dim in and hold the candlelight — a beat longer when the whole journey
    // closes. The scrim never fades back to the page: we navigate home while it
    // is still opaque, so the pop transition carries the reader straight out of
    // the ceremony instead of re-showing the day beneath it first.
    scrimV.value = withTiming(1, { duration: 240, easing: EASE });
    glowV.value = withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) });
    sealV.value = withDelay(90, withSpring(1, { damping: 11, stiffness: 150, mass: 0.55 }));
    ring1V.value = withDelay(200, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    ring2V.value = withDelay(360, withTiming(1, { duration: 1050, easing: Easing.out(Easing.cubic) }));
    sealTextV.value = withDelay(340, withTiming(1, { duration: 460, easing: EASE }));
    // a second, rigid tap as the seal lands
    sealTimers.current.push(
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid), 130),
    );
    sealTimers.current.push(
      setTimeout(() => {
        // The rate-app ask is spent only on a peak (a week in, a part or book
        // finished, a streak landmark) and waits for Home, so it never lands
        // over the ceremony or the quiz. `journey` predates this seal — count
        // today's day in.
        if (moment.peak) {
          queueReviewAsk({
            active: {
              days: journey.days.map(d =>
                d.index === dayIndex ? { ...d, completed: true } : d,
              ),
            },
            history,
          });
        }
        triggerNotificationPrime('journey_day_completed');
        // A quiz right after its chapter is the day's reward (Day 1 included).
        if (quizNext) router.replace({ pathname: '/journey/quiz', params: { key: quizNext } });
        else router.dismissTo('/(tabs)');
      }, graduates ? 2600 : moment.milestone ? 2600 : 2200),
    );
  }

  const Ground = () => (
    <LinearGradient colors={p.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
  );

  if (journeyLoading && !journey && !detourKey) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bgFlat }]}>
        <StatusBar style={p.statusBar} />
        <Ground />
        <SelahSpinner size={20} color={p.gilt} />
      </View>
    );
  }

  if ((!journey && !detourKey) || !day) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bgFlat }]}>
        <StatusBar style={p.statusBar} />
        <Ground />
        <Text style={[styles.missing, { color: p.bone2 }]}>This day isn’t available.</Text>
        <Pressable onPress={leaveReading} hitSlop={10}>
          <Text style={[styles.missingBack, { color: p.gilt }]}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: p.bgFlat }]}>
      <StatusBar style={p.statusBar} />
      <Ground />

      {/* The header — a single quiet row: bare gilt back-chevron, a compact day
          button at center (tap to drop the day picker), and the journey menu.
          The day rail no longer occupies a permanent tier; it lives in the
          picker below. */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.chromeRow}>
          <Pressable
            onPress={leaveReading}
            hitSlop={14}
            style={({ pressed }) => [styles.chromeBtn, { opacity: pressed ? 0.4 : 1 }]}
          >
            <Feather name="chevron-left" size={25} color={p.gilt} />
          </Pressable>

          {/* A book day just names the day: the reading path is how a reader
              moves between days and changes journey, so there's no picker and
              no menu here. Short plans have no path and keep both. */}
          {bookDay ? (
            <View style={[styles.dayButton, { borderColor: p.giltSoft, backgroundColor: p.field }]}>
              <Text style={[styles.dayButtonText, { color: p.gilt }]}>
                {detourKey ? 'DETOUR' : `DAY ${dayIndex + 1} OF ${journey!.days.length}`}
              </Text>
              {day.completed && <Feather name="check" size={12} color={p.gilt} />}
            </View>
          ) : (
            <Pressable
              onPress={toggleDayMenu}
              hitSlop={10}
              style={({ pressed }) => [
                styles.dayButton,
                { borderColor: p.giltSoft, backgroundColor: p.field, opacity: pressed ? 0.62 : 1 },
              ]}
            >
              <Text style={[styles.dayButtonText, { color: p.gilt }]}>
                {`DAY ${dayIndex + 1} OF ${journey!.days.length}`}
              </Text>
              {day.completed && <Feather name="check" size={12} color={p.gilt} />}
              <Animated.View style={dayChevronStyle}>
                <Feather name="chevron-down" size={13} color={p.gilt} />
              </Animated.View>
            </Pressable>
          )}

          {bookDay ? (
            <View style={[styles.chromeBtn, styles.chromeBtnEnd]} />
          ) : (
            <Pressable
              onPress={startDifferentJourney}
              hitSlop={14}
              style={({ pressed }) => [styles.chromeBtn, styles.chromeBtnEnd, { opacity: pressed ? 0.4 : 1 }]}
            >
              <Feather name="more-horizontal" size={20} color={p.gilt} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.scrollArea}>
      <ScrollView
        ref={mainRef}
        onScroll={readingPosition.onScroll}
        onContentSizeChange={readingPosition.onContentSizeChange}
        scrollEventThrottle={100}
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 48 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <Animated.View style={enterStyle}>
          {/* ── The lit opening ── */}
          <WrapText text={day.theme} style={[styles.theme, { color: p.bone }]} />

          {bookDay ? (
            <BookDayReading day={day} p={p} onAsk={detourKey ? undefined : askAboutDay}>
              {/* The chapter itself: opens in the Bible reader with the guide's
                  marks on it, and Done there ticks it. */}
              <DaySection p={p} label={detourKey ? (dayPassages.length > 1 ? 'THE PASSAGES' : 'THE PASSAGE') : day.verseEnd != null ? 'TODAY’S READING' : 'TODAY’S CHAPTER'}>
                <View style={styles.passageList}>
                  {dayPassages.map((passage, i) => renderPassageRow(passage, i === dayPassages.length - 1))}
                </View>
              </DaySection>
            </BookDayReading>
          ) : (
          <>
          {/* ── The devotional comes first, followed by its Scripture readings. ── */}
          <View style={styles.chapter}>
            <ExplanationBlock
              p={p}
              loading={explaining || (!day.explanation && !explainError && !passageError)}
              done={explainDone}
              onDone={() => {
                const pending = pendingExplanationRef.current;
                pendingExplanationRef.current = null;
                if (pending) setDayExplanation(pending.target, pending.text);
                setExplaining(false);
                setExplainDone(false);
              }}
              text={day.explanation}
              // A failed passage download blocks the devotional the same way a
              // failed generation does; its retry re-fetches instead.
              error={explainError ?? passageError}
              onRetry={explainError ? runExplain : retryPassage}
            />
          </View>

          {/* ── READ: the passages behind it. Each opens in the Bible reader;
              Done there ticks its row — by the reader's own hand, never by scrolling. ── */}
          <DaySection p={p} label="THE PASSAGES">
            <View style={styles.passageList}>
              {dayPassages.map((passage, i) => renderPassageRow(passage, i === dayPassages.length - 1))}
            </View>
          </DaySection>
          </>
          )}

          {/* ── Close the day: a gilt-hairline pill echoing the day index. ── */}
          <Pressable
            onPress={complete}
            hitSlop={10}
            style={({ pressed }) => [
              styles.complete,
              { borderColor: p.giltSoft, backgroundColor: p.field, opacity: pressed ? 0.62 : 1 },
            ]}
          >
            <Ionicons name="checkmark" size={15} color={p.gilt} />
            <Text style={[styles.completeText, { color: p.gilt }]}>
              {day.completed
                ? completedLabel(day.completedAt)
                : detourKey ? 'BACK TO THE ROAD' : isFirstReadingDay ? 'FINISH TODAY' : 'MARK DAY COMPLETE'}
            </Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
      </View>

      {/* The day picker — a small card that drops from the day button. Each day
          is a serif numeral pinned to a fine rule: the day being read lit gilt
          with a bold node, sealed days keep a small filled node, unfinished
          days sit faint and open — by true completion, not position, so a
          read-ahead day shows sealed and skipped days stay open. */}
      {journey && !detourKey ? (<>
      <Animated.View
        pointerEvents={dayMenuOpen ? 'auto' : 'none'}
        style={[styles.menuBackdrop, menuBackdropStyle]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={closeDayMenu} />
      </Animated.View>
      <Animated.View
        pointerEvents={dayMenuOpen ? 'auto' : 'none'}
        style={[
          styles.menuCard,
          { top: insets.top + 58, backgroundColor: p.card, borderColor: p.giltLine, shadowColor: p.actionShadow },
          menuCardStyle,
        ]}
      >
        <WrapText text={journey.title} style={[styles.menuTitle, { color: p.bone }]} maxLines={2} />
        {/* Up to 10 days sit on one rule; a book journey's 16-28 wrap onto rows
            of 8, each its own rule, every cell the same width. */}
        {pickerRows(journey.days.length).map(([from, to], row) => (
          <View
            key={from}
            style={[styles.daysRow, row > 0 && styles.daysRowNext, journey.days.length > PICKER_ONE_ROW_MAX && { width: `${((to - from) / PICKER_ROW) * 100}%` }]}
          >
            <View style={[styles.measureRule, { backgroundColor: p.giltLine }]} pointerEvents="none" />
            {journey.days.slice(from, to).map((d, j) => {
              const i = from + j;
              const isCurrent = i === dayIndex;
              const sealed = d.completed;
              return (
                <Pressable key={d.index} onPress={() => goToDay(i)} style={styles.dayCell} hitSlop={6}>
                  <View style={styles.dayNumWrap}>
                    <Text
                      style={[
                        isCurrent ? styles.dayNumCurrent : styles.dayNum,
                        {
                          color: isCurrent ? p.gilt : sealed ? p.giltDim : p.bone3,
                          opacity: isCurrent ? 1 : sealed ? 0.95 : 0.85,
                        },
                      ]}
                    >
                      {i + 1}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.node,
                      isCurrent
                        ? { backgroundColor: p.gilt, borderColor: p.gilt, transform: [{ scale: 1.5 }] }
                        : sealed
                          ? { backgroundColor: p.giltDim, borderColor: p.giltDim }
                          : { backgroundColor: p.card, borderColor: p.giltSoft },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        ))}
        {bookDay ? (
          <Pressable
            onPress={() => {
              closeDayMenu();
              if (!claimNavigation()) return;
              // The path is Home, so go back to the tab instead of stacking a copy.
              router.dismissTo('/(tabs)');
            }}
            hitSlop={8}
            style={({ pressed }) => [styles.menuPathLink, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Text style={[styles.menuPathText, { color: p.gilt }]}>
              SEE THE WHOLE PATH
              <Text style={styles.menuPathArrow}>{' →'}</Text>
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
      </>) : null}

      {/* The completion seal — a warm field of light with a solid terracotta
          seal lifted off the page: depth and saturation, not pale-on-pale. On
          the day that finishes the journey it reads "Journey complete" with the
          plan's name and holds a beat longer. */}
      {completing && (
        <Animated.View style={[styles.celOverlay, scrimStyle]}>
          <LinearGradient colors={p.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
          <View style={[styles.celCenter, { marginTop: -24 }]}>
            <View style={styles.celMedallionWrap}>
              <Animated.View style={[styles.celGlow, { backgroundColor: p.lampCore, shadowColor: p.lampCore }, glowStyle]} pointerEvents="none" />
              <Animated.View style={[styles.celRing, { borderColor: p.giltSoft }, ring2Style]} pointerEvents="none" />
              <Animated.View style={[styles.celRing, { borderColor: p.gilt }, ring1Style]} pointerEvents="none" />
              <Animated.View style={[styles.celSeal, { borderColor: 'rgba(120, 54, 22, 0.35)', shadowColor: p.actionShadow }, sealStyle]}>
                <LinearGradient
                  colors={p.accentGrad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.celSealFill}
                />
                <View style={[styles.celSealEdge, { backgroundColor: p.accentTopEdge }]} pointerEvents="none" />
                <View style={[styles.celSealInner, { borderColor: 'rgba(255, 247, 238, 0.45)' }]} pointerEvents="none" />
                <Ionicons name="checkmark" size={54} color={p.onAccent} style={styles.celCheck} />
              </Animated.View>
            </View>
            <Animated.View style={[styles.celTextWrap, sealTextStyle]}>
              <Text style={[styles.celTitle, { color: p.bone, textAlign: 'center' }]}>
                {detourKey ? 'Detour complete' : completingJourney ? bookFinishedLine(journey!) ?? 'Journey complete' : 'Day complete'}
              </Text>
              <Text style={[styles.celMeta, { color: p.gilt }]} numberOfLines={1}>
                {detourKey
                  ? 'BACK TO THE ROAD'
                  : completingJourney ? journey!.title.toUpperCase() : `DAY ${dayIndex + 1} OF ${journey!.days.length}`}
              </Text>
              {!detourKey && sealReward && sealReward.to > 0 ? (
                <View style={styles.celStreakRow}>
                  <Animated.View style={streakBumpStyle}>
                    <Ionicons name="flame" size={17} color={p.accentGrad[1]} />
                  </Animated.View>
                  <Animated.Text style={[styles.celStreak, { color: p.bone }, streakBumpStyle]}>
                    {streakShown || sealReward.to}
                  </Animated.Text>
                  <Text style={[styles.celStreakUnit, { color: p.bone2 }]}>
                    day streak
                  </Text>
                </View>
              ) : null}
              {!detourKey && sealReward?.milestone ? (
                <Text style={[styles.celMilestone, { color: p.gilt }]}>{sealReward.milestone}</Text>
              ) : null}
            </Animated.View>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// One beat of the day: a hairline rule, the eyebrow, the body.
function DaySection({
  p,
  label,
  onLayout,
  children,
}: {
  p: Pal;
  label: string;
  onLayout?: (event: { nativeEvent: { layout: { y: number; height: number } } }) => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section} onLayout={onLayout}>
      <View style={[styles.sectionRule, { backgroundColor: p.giltLine }]} />
      <View style={styles.eyebrowRow}>
        <View style={[styles.tick, { backgroundColor: p.gilt }]} />
        <Text style={[styles.eyebrow, { color: p.gilt }]}>{label}</Text>
      </View>
      {children}
    </View>
  );
}

function ExplanationBlock({
  p,
  loading,
  done,
  onDone,
  text,
  error,
  onRetry,
}: {
  p: Pal;
  loading: boolean;
  done: boolean;
  onDone: () => void;
  text?: string;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <View accessible={!!text} accessibilityRole={text ? 'text' : undefined} accessibilityLabel={text}>
      {text ? (
        <WrapText text={text} style={[styles.explanation, { color: p.bone }]} />
      ) : loading ? (
        <View style={styles.loadingRow}>
          <SelahSpinner size={20} color={p.gilt} fill done={done} onDone={onDone} />
          <Text style={[styles.loadingText, { color: p.bone3 }]}>Preparing your devotional…</Text>
        </View>
      ) : error ? (
        <View>
          <WrapText text={error} style={[styles.blockError, { color: p.bone2 }]} />
          <Pressable onPress={onRetry} hitSlop={8} style={styles.retry}>
            <Text style={[styles.retryText, { color: p.gilt }]}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollArea: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  missing: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18 },
  missingBack: { fontFamily: 'Newsreader_500Medium', fontSize: 16 },

  // Header — one quiet row: bare gilt glyphs flanking the compact day button.
  header: { paddingBottom: 6 },
  chromeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, paddingHorizontal: 16 },
  chromeBtn: { width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' },
  chromeBtnEnd: { alignItems: 'flex-end' },
  // a slim gilt-hairline pill: the day index, tap to drop the picker
  dayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingLeft: 16,
    paddingRight: 13,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dayButtonText: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 1.8, includeFontPadding: false },

  // The day picker card + its backdrop
  menuBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20, 13, 6, 0.22)', zIndex: 15 },
  menuCard: {
    position: 'absolute',
    left: 20,
    right: 20,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    zIndex: 20,
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  menuPathLink: { marginTop: 20, alignItems: 'center' },
  menuPathText: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.6, includeFontPadding: false },
  menuPathArrow: { fontFamily: 'Newsreader_400Regular', fontSize: 12, letterSpacing: 0 },
  menuTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 17, lineHeight: 23, letterSpacing: -0.1, textAlign: 'center', includeFontPadding: false, marginBottom: 20 },

  // The measure — serif day numerals pinned to a fine rule, each over a node.
  daysRow: { flexDirection: 'row', alignItems: 'flex-start', position: 'relative' },
  daysRowNext: { marginTop: 12 },
  // the continuous rule runs through every node's center (node center ≈ 37.5px)
  measureRule: { position: 'absolute', left: 4, right: 4, top: 37, height: StyleSheet.hairlineWidth },
  dayCell: { flex: 1, alignItems: 'center' },
  dayNumWrap: { height: 26, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: 'Newsreader_400Regular', fontSize: 16, lineHeight: 22, includeFontPadding: false, textAlign: 'center' },
  dayNumCurrent: { fontFamily: 'Newsreader_600SemiBold', fontSize: 18, lineHeight: 22, includeFontPadding: false, textAlign: 'center' },
  // a node punctuating the rule: filled for done/current, open (paper-filled) ahead
  node: { width: 5, height: 5, borderRadius: 2.5, borderWidth: StyleSheet.hairlineWidth, marginTop: 9 },

  content: { paddingHorizontal: 28, paddingTop: 18 },

  // The lit opening
  theme: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 37,
    lineHeight: 45,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 18,
    includeFontPadding: false,
  },
  reference: {
    fontFamily: 'Newsreader_500Medium_Italic',
    fontSize: 12.5,
    letterSpacing: 1.6,
    textAlign: 'center',
    marginTop: 16,
  },

  // The chapter, straight under the title
  chapter: { marginTop: 6 },

  // READ rows
  passageList: { marginTop: 4 },
  passageRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15 },
  readRing: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  passageMeta: { flex: 1 },
  passageRef: { fontFamily: 'Newsreader_500Medium', fontSize: 18.5, includeFontPadding: false },
  passageNote: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 14.5, lineHeight: 20, marginTop: 3 },

  // Apparatus sections
  section: { marginTop: 30 },
  sectionRule: { height: StyleSheet.hairlineWidth, marginBottom: 22 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tick: { width: 16, height: 1.5, borderRadius: 1 },
  eyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  explanation: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 29, marginTop: 16 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  loadingText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15 },
  blockError: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, lineHeight: 22, marginTop: 14 },
  retry: { marginTop: 10 },
  retryText: { fontFamily: 'Newsreader_500Medium', fontSize: 15 },

  // Complete — a slim gilt-hairline pill, the same design as the day index button
  complete: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 24,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 38,
  },
  completeText: { fontFamily: 'Newsreader_500Medium', fontSize: 12, letterSpacing: 1.8, includeFontPadding: false },

  // The completion seal overlay — a warm field of light, a lifted terracotta seal
  celOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 50, elevation: 30 },
  celCenter: { alignItems: 'center' },
  celMedallionWrap: { width: 124, height: 124, alignItems: 'center', justifyContent: 'center' },
  // a soft warm halo behind the seal — a small core whose shadow blooms outward
  celGlow: {
    position: 'absolute', top: 26, left: 26, width: 72, height: 72, borderRadius: 36,
    shadowOpacity: 0.85, shadowRadius: 70, shadowOffset: { width: 0, height: 0 },
  },
  // the two light ripples, concentric with the disc
  celRing: { position: 'absolute', top: 4, left: 4, width: 116, height: 116, borderRadius: 58, borderWidth: 1.5 },
  // the struck seal — a solid terracotta disc lifted off the page
  celSeal: {
    width: 116, height: 116, borderRadius: 58, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.34, shadowRadius: 24, shadowOffset: { width: 0, height: 16 }, elevation: 14,
  },
  celSealFill: { ...StyleSheet.absoluteFillObject, borderRadius: 58 },
  // a hairline of light along the disc's top edge
  celSealEdge: { position: 'absolute', top: 0, left: 28, right: 28, height: 1 },
  // the concentric inner rule — a cream editorial detail on the terracotta
  celSealInner: { position: 'absolute', top: 12, left: 12, right: 12, bottom: 12, borderRadius: 46, borderWidth: StyleSheet.hairlineWidth },
  celCheck: { textShadowColor: 'rgba(90, 38, 12, 0.3)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  celTextWrap: { alignItems: 'center', marginTop: 34 },
  celTitle: { fontFamily: 'Newsreader_400Regular', fontSize: 33, letterSpacing: -0.3, includeFontPadding: false },
  celMeta: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 2.4, marginTop: 13 },
  celStreakRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 22 },
  celStreak: { fontFamily: 'Newsreader_500Medium', fontSize: 22, lineHeight: 26, includeFontPadding: false },
  celStreakUnit: { fontFamily: 'Newsreader_400Regular', fontSize: 16, lineHeight: 22, includeFontPadding: false },
  celMilestone: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 17, lineHeight: 22, marginTop: 10 },
});
