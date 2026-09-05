import { useNotificationPrime } from '@/lib/notifications/NotificationPrimeProvider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useScreenKeyboardPad } from '@/lib/keyboardPad';
import { fetchPassageVerses, getCachedPassageVerses, prefetchChapters } from '@/lib/bibleApi';
import { explainBiblePassage, generateJourneyReflectionClose, generateJourneyReflectionQuestion } from '@/lib/bibleExplain';
import { generateQuickPrayer } from '@/lib/quickPrayer';
import { maybeAskForReview } from '@/lib/reviewPrompt';
import { useJourney } from '@/lib/useJourney';
import { useTranslation } from '@/lib/useTranslation';
import { capReservePx } from '@/lib/dropCapReserve';
import WrapText, { type WrapSegment } from '@/components/WrapText';
import { dayReference, type Journey, type JourneyDay } from '@/lib/journey/types';
import { setVerseTarget } from '@/lib/verseTarget';
import { useLastRead } from '@/lib/useLastRead';
import { NativeTabBar } from '@/modules/liquid-glass';
import type { Translation } from '@/constants/BibleBooks';
import { GuestLimitError, type ScriptureSourcePayload } from '@/lib/openRouterProxy';

// ─────────────────────────────────────────────────────────────────────────────
// By Lamplight.
//
// "Your word is a lamp to my feet, a light to my path." (Ps 119:105). Opening a
// day is a hushed, focused reading moment lit by a single warm glow — the
// Scripture is the light. Dark mode is a candlelit sanctuary (bone on near-
// black); light mode is the same room at dawn (deep espresso ink on warm paper,
// morning light washing over the opening). Both stay warm and high-contrast so
// the reading reads crisp and premium. Gilt carries every editorial mark; one
// warm terracotta band closes the day. The glow breathes slowly — a held
// breath, the meaning of "Selah."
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

// The day index: every day is a serif numeral you can read and tap. The current
// day is lit gilt and underlined; days behind are dim gilt, days ahead faint.

type Pal = {
  bg: readonly [string, string, string];
  bgFlat: string;
  card: string;
  lamp: string;
  lampCore: string;
  lampOpacity: { lamp: number; core: number };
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
    lamp: '#E6A258',
    lampCore: '#F2C277',
    lampOpacity: { lamp: 0.5, core: 0.55 },
    // ink set — deep and warm for real contrast on paper
    bone: '#2A1B10',
    bone2: '#5A4632',
    bone3: '#8A7156',
    bone4: '#B6A088',
    // gilt — bronze-gold that reads crisply on light
    gilt: '#A8662A',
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
    lamp: '#C77A3C',
    lampCore: '#E8A75C',
    lampOpacity: { lamp: 1, core: 1 },
    bone: '#F7F2E8',
    bone2: '#E4DDD0',
    bone3: '#C2BAAA',
    bone4: '#A59C8E',
    gilt: '#E8BF82',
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

// Line-1 room for the overlaid drop cap comes from real Newsreader glyph metrics
// (lib/dropCapReserve) — NOT from a runtime onLayout measurement, which on this
// RN New-Arch build mis-measures custom-font text and made the cap jump around
// (too far / overlapping / "fixing itself").

export default function JourneyDayScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const triggerNotificationPrime = useNotificationPrime();
  const params = useLocalSearchParams<{ day: string }>();
  // The day thread switches days IN PLACE — the content updates on this same
  // page rather than pushing a new screen. The route param only decides which
  // day we open on.
  const [dayIndex, setDayIndex] = useState(() => Number(params.day));
  useEffect(() => {
    setDayIndex(Number(params.day));
  }, [params.day]);

  const { active, history, loading: journeyLoading, markDayComplete, setDayExplanation, setDayPrayer, saveDayReflection } = useJourney();
  // The journey as it looked when the seal was struck. markDayComplete persists
  // IMMEDIATELY on tap (an app killed or crashing during the 1.6–2.6s ceremony
  // must never lose the completion), but on the graduating day that write nulls
  // `active` — rendering from this frozen copy is what keeps the screen from
  // swapping to its "day isn't available" branch mid-seal.
  const [sealedJourney, setSealedJourney] = useState<Journey | null>(null);
  const [, setLastRead] = useLastRead();
  // Translation is app-wide: the passage, explanation, and reflection all read
  // in the reader's current translation, not a snapshot from journey creation.
  const [translation] = useTranslation();

  const journey = sealedJourney ?? active;
  const day: JourneyDay | undefined = journey?.days[dayIndex];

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
  const [passageError, setPassageError] = useState<string | null>(null);

  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  // A finished explanation parks here while the fill-ring sweeps closed; the
  // ring's onDone (or a day/translation switch) applies it to the plan. The seq
  // guards the in-flight request against those switches — this screen swaps days
  // in place rather than remounting.
  const [explainDone, setExplainDone] = useState(false);
  const pendingExplanationRef = useRef<{ dayIndex: number; text: string } | null>(null);
  const explainSeqRef = useRef(0);

  const reference = day ? dayReference(day) : '';
  const scriptureSource = useMemo<ScriptureSourcePayload | undefined>(() => day
    ? {
        bookId: day.bookId,
        chapter: day.chapter,
        verseStart: day.verseStart,
        verseEnd: day.verseEnd ?? day.verseStart,
      }
    : undefined,
  [day]);
  const passageText = useMemo(
    () => (verses ? verses.map(v => `${v.verse}. ${v.text.trim()}`).join('\n') : ''),
    [verses],
  );

  // The opening drop cap is lifted OUT of the paragraph (rendered absolutely)
  // because an oversized inline glyph forces its line taller on iOS — clipping or
  // a floated first line. Here we split verse 1 into its leading punctuation, the
  // initial letter, and the remainder so the body can flow in uniform lines while
  // the big initial overlays the top-left.
  const firstCap = useMemo(() => {
    const first = verses?.[0];
    if (!first) return null;
    const body = first.text.trim().replace(/\s*\n\s*/g, ' ');
    const m = body.match(/[\p{L}\p{N}]/u);
    const at = m ? body.indexOf(m[0]) : 0;
    return { lead: body.slice(0, at), char: body.charAt(at), rest: body.slice(at + 1) };
  }, [verses]);

  // Focused reading — hide the tab bar while inside a day. Re-hides on every
  // focus (not just mount) so returning from a pushed screen (e.g. /journey/new)
  // keeps the bar hidden; the tab screens restore it when you leave the flow.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    }, []),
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

  // The lamp breathes — a slow, shallow swell. A held breath: Selah.
  const breath = useSharedValue(0.7);
  useEffect(() => {
    breath.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [breath]);
  const lampStyle = useAnimatedStyle(() => ({ opacity: (0.66 + breath.value * 0.34) * p.lampOpacity.lamp }));
  const coreStyle = useAnimatedStyle(() => ({ opacity: (0.66 + breath.value * 0.34) * p.lampOpacity.core }));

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
      setPassageError(null);
      setExplainError(null);
    }
    if (getCachedPassageVerses(day.bookId, day.chapter, day.verseStart, day.verseEnd, translation)) return;
    let cancelled = false;
    (async () => {
      try {
        const sliced = await fetchPassageVerses(day.bookId, day.chapter, day.verseStart, day.verseEnd, translation);
        if (cancelled) return;
        setLoaded({ key: passageKey, verses: sliced });
        setPassageError(null);
      } catch {
        if (!cancelled) setPassageError('Couldn’t load this passage. Check your connection and try again.');
      }
    })();
    return () => { cancelled = true; };
  }, [day, journey, translation, passageKey]);

  // Warm every other day's chapter in the background so flipping through the plan
  // is instant. Idempotent — skips chapters already cached.
  useEffect(() => {
    if (!journey) return;
    prefetchChapters(
      journey.days.map(d => ({ bookId: d.bookId, chapter: d.chapter })),
      translation,
    );
  }, [journey, translation]);

  const runExplain = useCallback(async () => {
    if (!day || !journey || !passageText || explaining) return;
    const seq = (explainSeqRef.current += 1);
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
      });
      if (seq !== explainSeqRef.current) {
        // Reader moved on mid-request — persist quietly so this day is ready later.
        setDayExplanation(dayIndex, text);
        return;
      }
      // Held back until the ring sweeps shut; its onDone reveals the text.
      pendingExplanationRef.current = { dayIndex, text };
      setExplainDone(true);
    } catch (e) {
      if (seq !== explainSeqRef.current) return;
      // GuestLimitError's message is empty (the upsell modal is the one surface
      // that explains it) — but this section auto-opens, so a wordless body here
      // reads as broken. Give it a quiet line; "Try again" works once they've
      // created an account.
      setExplainError(
        e instanceof GuestLimitError
          ? 'The free explanations are used up for now.'
          : e instanceof Error && e.message
            ? e.message
            : 'Couldn’t write the explanation. Please try again.',
      );
      setExplaining(false);
    }
  }, [day, journey, passageText, explaining, reference, scriptureSource, setDayExplanation, dayIndex, translation]);

  // Day or translation switched while an explanation was mid-handshake: apply a
  // finished-but-unrevealed text and reset the ring state so `explaining` can't
  // strand `true` after its spinner unmounted.
  const prevExplainKeyRef = useRef(passageKey);
  useEffect(() => {
    if (prevExplainKeyRef.current === passageKey) return;
    prevExplainKeyRef.current = passageKey;
    explainSeqRef.current += 1;
    const pending = pendingExplanationRef.current;
    if (pending) {
      pendingExplanationRef.current = null;
      setDayExplanation(pending.dayIndex, pending.text);
    }
    setExplaining(false);
    setExplainDone(false);
  }, [passageKey, setDayExplanation]);

  // Generate the explanation automatically the first time the passage is ready.
  useEffect(() => {
    if (day && !day.explanation && passageText && !explaining && !explainError) {
      runExplain();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passageText, day?.explanation]);

  const mainRef = useRef<ScrollView>(null);
  const reflectionSectionYRef = useRef(0);
  const reflectionInputFocusedRef = useRef(false);
  // Android keyboard pad (see lib/keyboardPad): KeyboardAvoidingView is iOS-only
  // app-wide, so without this the reflect answer field only clears the keyboard
  // when there happens to be enough content below it to scroll against. The pad
  // gives scrollReflectionIntoView real room to anchor the section above the
  // keyboard. No pin-to-end — the input sits mid-content.
  const { padStyle } = useScreenKeyboardPad();

  const scrollReflectionIntoView = useCallback(() => {
    // Anchor the whole reflection block near the top of the reading area. If we
    // scroll the input itself to the keyboard, a longer generated question can
    // be pushed above the screen even though its answer field is visible.
    requestAnimationFrame(() => {
      mainRef.current?.scrollTo({
        y: Math.max(0, reflectionSectionYRef.current - 14),
        animated: true,
      });
    });
  }, []);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      if (reflectionInputFocusedRef.current) scrollReflectionIntoView();
    });
    return () => subscription.remove();
  }, [scrollReflectionIntoView]);

  const focusReflectionInput = useCallback(() => {
    reflectionInputFocusedRef.current = true;
    // `keyboardDidShow` handles a newly opened keyboard after the avoiding view
    // has resized. This path covers returning to the field while it is open.
    if (Keyboard.isVisible()) scrollReflectionIntoView();
  }, [scrollReflectionIntoView]);

  const blurReflectionInput = useCallback(() => {
    reflectionInputFocusedRef.current = false;
  }, []);

  function goToDay(i: number) {
    closeDayMenu();
    if (i === dayIndex) return;
    Haptics.selectionAsync();
    // jump back to the top so the new day reads from its opening, then swap
    mainRef.current?.scrollTo({ y: 0, animated: false });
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

  function openInReader() {
    if (!day) return;
    Haptics.selectionAsync();
    setVerseTarget(day.verseStart, day.verseEnd);
    setLastRead({ bookId: day.bookId, chapter: day.chapter });
    router.replace('/(tabs)/bible');
  }

  function startDifferentJourney() {
    Haptics.selectionAsync();
    Alert.alert(
      'Start a different journey?',
      "You can pick a new path or shape your own. We'll confirm before replacing this one.",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Choose new', onPress: () => router.push('/journey/new') },
      ],
    );
  }

  function complete() {
    if (!day || !journey || completing) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Already sealed — slip back without a second celebration.
    if (day.completed) {
      router.back();
      return;
    }
    setCompleting(true);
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
    track('journey_day_completed', { day_index: dayIndex, ...journeyProps });
    if (graduates) {
      track('journey_completed', journeyProps);
    }
    setCompletingJourney(graduates);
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
        // Rate-app ask rides the seal's afterglow: fire-and-forget as we leave,
        // so the sheet (if the gates and the OS allow it) lands over Home, never
        // over the ceremony. `journey` predates this seal — count today's day in.
        maybeAskForReview({
          active: {
            days: journey.days.map(d =>
              d.index === dayIndex ? { ...d, completed: true } : d,
            ),
          },
          history,
        });
        triggerNotificationPrime('journey_day_completed');
        router.dismissTo('/(tabs)');
      }, graduates ? 2600 : 1600),
    );
  }

  const Ground = () => (
    <>
      <LinearGradient colors={p.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
      {/* the lamp: a warm glow high on the page, breathing slowly */}
      <Animated.View style={[styles.lamp, { backgroundColor: p.lamp, shadowColor: p.lamp }, lampStyle]} pointerEvents="none" />
      <Animated.View style={[styles.lampCore, { backgroundColor: p.lampCore, shadowColor: p.lampCore }, coreStyle]} pointerEvents="none" />
    </>
  );


  if (journeyLoading && !journey) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bgFlat }]}>
        <StatusBar style={p.statusBar} />
        <Ground />
        <SelahSpinner size={20} color={p.gilt} />
      </View>
    );
  }

  if (!journey || !day) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bgFlat }]}>
        <StatusBar style={p.statusBar} />
        <Ground />
        <Text style={[styles.missing, { color: p.bone2 }]}>This day isn’t available.</Text>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[styles.missingBack, { color: p.gilt }]}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: p.bgFlat }]}
    >
      <StatusBar style={p.statusBar} />
      <Ground />

      {/* The header — a single quiet row: bare gilt back-chevron, a compact day
          button at center (tap to drop the day picker), and the journey menu.
          The day rail no longer occupies a permanent tier; it lives in the
          picker below. */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.chromeRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={14}
            style={({ pressed }) => [styles.chromeBtn, { opacity: pressed ? 0.4 : 1 }]}
          >
            <Feather name="chevron-left" size={25} color={p.gilt} />
          </Pressable>

          <Pressable
            onPress={toggleDayMenu}
            hitSlop={10}
            style={({ pressed }) => [
              styles.dayButton,
              { borderColor: p.giltSoft, backgroundColor: p.field, opacity: pressed ? 0.62 : 1 },
            ]}
          >
            <Text style={[styles.dayButtonText, { color: p.gilt }]}>
              {`DAY ${dayIndex + 1} OF ${journey.days.length}`}
            </Text>
            {day.completed && <Feather name="check" size={12} color={p.gilt} />}
            <Animated.View style={dayChevronStyle}>
              <Feather name="chevron-down" size={13} color={p.gilt} />
            </Animated.View>
          </Pressable>

          <Pressable
            onPress={startDifferentJourney}
            hitSlop={14}
            style={({ pressed }) => [styles.chromeBtn, styles.chromeBtnEnd, { opacity: pressed ? 0.4 : 1 }]}
          >
            <Feather name="more-horizontal" size={20} color={p.gilt} />
          </Pressable>
        </View>
      </View>

      <Animated.View style={[styles.scrollArea, padStyle]}>
      <ScrollView
        ref={mainRef}
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 48 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <Animated.View style={enterStyle}>
          {/* ── The lit opening ── */}
          <WrapText text={day.theme} style={[styles.theme, { color: p.bone }]} />
          <Text style={[styles.reference, { color: p.gilt }]}>{reference.toUpperCase()}</Text>
          <Ornament p={p} />

          {/* ── The Scripture: lit text, opened by a glowing initial. ── */}
          <View style={styles.passageWrap}>
            {passageError ? (
              <WrapText text={passageError} style={[styles.passageError, { color: p.bone2 }]} />
            ) : !verses ? (
              <SelahSpinner size={20} color={p.gilt} style={{ marginVertical: 36, alignSelf: 'center' }} />
            ) : (
              <>
                {/* The big initial, lifted out of the flow so it can't stretch the
                    first line. Its line stays a normal 32px row; this overlays it. */}
                {firstCap && (
                  <Text style={styles.versalLayer} allowFontScaling={false}>
                    <Text style={[styles.versalLead, { color: p.bone }]}>{firstCap.lead}</Text>
                    <Text style={[styles.versal, { color: p.gilt }]}>{firstCap.char}</Text>
                  </Text>
                )}
                <WrapText
                  style={[styles.passage, { color: p.bone }]}
                  // Line-1 room for the overlaid cap: a fixed-width spacer at the
                  // head of the word row, sized from real glyph metrics so the
                  // text sits exactly CAP_GAP from the initial's ink edge.
                  leading={firstCap ? <View style={{ width: capReservePx(firstCap.lead, firstCap.char) }} /> : undefined}
                  segments={verses.flatMap((v, i): WrapSegment[] => {
                    const body = v.text.trim().replace(/\s*\n\s*/g, ' ');
                    if (i === 0 && firstCap) return [{ text: `${firstCap.rest} ` }];
                    return [
                      // The number keeps the body's 32px line so its row can't
                      // collapse shorter than the text rows around it.
                      { text: `${v.verse} `, style: [styles.verseNum, { color: p.giltDim }] },
                      { text: `${body} ` },
                    ];
                  })}
                />
              </>
            )}
          </View>

          <Ornament p={p} />

          <Pressable onPress={openInReader} hitSlop={10} style={styles.readerLink}>
            <Text style={[styles.readerLinkText, { color: p.bone3 }]}>Read the full chapter</Text>
            <Ionicons name="arrow-forward" size={12} color={p.bone3} />
          </Pressable>

          {/* ── The apparatus, read by the same lamp: meaning, reflection, prayer. ── */}
          <View style={styles.section}>
            <View style={[styles.sectionRule, { backgroundColor: p.giltLine }]} />
            <ExplanationBlock
              p={p}
              reference={reference}
              loading={explaining}
              done={explainDone}
              onDone={() => {
                const pending = pendingExplanationRef.current;
                pendingExplanationRef.current = null;
                if (pending) setDayExplanation(pending.dayIndex, pending.text);
                setExplaining(false);
                setExplainDone(false);
              }}
              text={day.explanation}
              error={explainError}
              onRetry={runExplain}
            />
          </View>

          <View
            style={styles.section}
            onLayout={(event) => {
              reflectionSectionYRef.current = event.nativeEvent.layout.y;
            }}
          >
            <View style={[styles.sectionRule, { backgroundColor: p.giltLine }]} />
            <ReflectBlock
              key={dayIndex}
              p={p}
              reference={reference}
              passageText={passageText}
              translation={translation}
              source={scriptureSource}
              theme={day.theme}
              explanation={day.explanation}
              previous={journey.days[dayIndex - 1]?.reflection}
              existing={day.reflection}
              onInputFocus={focusReflectionInput}
              onInputBlur={blurReflectionInput}
              onSave={(question, answer, response) => {
                // Saved to the plan/day only — journey reflections are not mirrored
                // into the Library.
                saveDayReflection(dayIndex, [question], [answer], response);
              }}
            />
          </View>

          <View style={styles.section}>
            <View style={[styles.sectionRule, { backgroundColor: p.giltLine }]} />
            <PrayBlock
              key={dayIndex}
              p={p}
              theme={day.theme}
              passageText={passageText}
              source={scriptureSource}
              translation={translation}
              existing={day.prayer}
              onSaved={prayer => setDayPrayer(dayIndex, prayer)}
            />
          </View>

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
              {day.completed ? completedLabel(day.completedAt) : 'MARK DAY COMPLETE'}
            </Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
      </Animated.View>

      {/* The day picker — a small card that drops from the day button. Each day
          is a serif numeral pinned to a fine rule: the day being read lit gilt
          with a bold node, sealed days keep a small filled node, unfinished
          days sit faint and open — by true completion, not position, so a
          read-ahead day shows sealed and skipped days stay open. */}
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
        <View style={styles.daysRow}>
          <View style={[styles.measureRule, { backgroundColor: p.giltLine }]} pointerEvents="none" />
          {journey.days.map((d, i) => {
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
      </Animated.View>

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
              <Text style={[styles.celTitle, { color: p.bone }]}>
                {completingJourney ? 'Journey complete' : 'Day complete'}
              </Text>
              <Text style={[styles.celMeta, { color: p.gilt }]} numberOfLines={1}>
                {completingJourney ? journey.title.toUpperCase() : `DAY ${dayIndex + 1} OF ${journey.days.length}`}
              </Text>
            </Animated.View>
          </View>
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  );
}

// A printer's ornament: a gilt lozenge flanked by fine rules.
function Ornament({ p }: { p: Pal }) {
  return (
    <View style={styles.ornament}>
      <View style={[styles.ornRule, { backgroundColor: p.giltSoft }]} />
      <View style={[styles.ornLozenge, { borderColor: p.gilt }]} />
      <View style={[styles.ornRule, { backgroundColor: p.giltSoft }]} />
    </View>
  );
}

function SectionLabel({ p, label }: { p: Pal; label: string }) {
  return (
    <View style={styles.eyebrowRow}>
      <View style={[styles.tick, { backgroundColor: p.gilt }]} />
      <Text style={[styles.eyebrow, { color: p.gilt }]}>{label}</Text>
    </View>
  );
}

function ExplanationBlock({
  p,
  reference,
  loading,
  done,
  onDone,
  text,
  error,
  onRetry,
}: {
  p: Pal;
  reference: string;
  loading: boolean;
  done: boolean;
  onDone: () => void;
  text?: string;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <View>
      <SectionLabel p={p} label="WHAT THIS MEANS" />
      {text ? (
        <WrapText text={text} style={[styles.explanation, { color: p.bone }]} />
      ) : loading ? (
        <View style={styles.loadingRow}>
          <SelahSpinner size={20} color={p.gilt} fill done={done} onDone={onDone} />
          <Text style={[styles.loadingText, { color: p.bone3 }]}>Reading it closely…</Text>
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

// The journey day's Reflect: ONE meaningful question, the reader's own answer,
// and a single warm line back from the companion that acknowledges them and hands
// them a tiny next step — not a multi-question worksheet, not a paragraph reply.
function ReflectBlock({
  p,
  reference,
  passageText,
  translation,
  source,
  theme,
  explanation,
  previous,
  existing,
  onInputFocus,
  onInputBlur,
  onSave,
}: {
  p: Pal;
  reference: string;
  passageText: string;
  translation: Translation;
  source?: ScriptureSourcePayload;
  // The day's own angle. Without these the question generator can only guess what
  // today was about from the raw passage, and every day collapses into the same
  // "name a worry, hand it to God" shape.
  theme: string;
  explanation?: string;
  // The previous day's saved reflection. Sent along with the question request so
  // today's question can pick up the reader's own thread from yesterday.
  previous?: { questions: string[]; answers: string[]; response?: string };
  existing?: { questions: string[]; answers: string[]; response?: string };
  onInputFocus: () => void;
  onInputBlur: () => void;
  onSave: (question: string, answer: string, response: string) => void;
}) {
  const [open, setOpen] = useState(!!existing);
  const [question, setQuestion] = useState<string | null>(existing?.questions[0] ?? null);
  // Tappable beginnings for the answer — a hesitant reader's legitimate first
  // move. Live only while the input is empty; a tap seeds the input, editable.
  const [starters, setStarters] = useState<string[]>([]);
  const [answer, setAnswer] = useState(existing?.answers[0] ?? '');
  const [response, setResponse] = useState<string | null>(existing?.response ?? null);
  // A reflection is "done" once the companion has written back. Older saved
  // reflections may predate that line — treat them as done too so they don't
  // re-open into an empty input.
  const [submitted, setSubmitted] = useState(!!existing?.response || (!!existing && !!existing.answers[0]?.trim()));
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function loadQuestion() {
    setLoadingQuestion(true);
    setError(null);
    try {
      const prevAnswer = previous?.answers[0]?.trim();
      const q = await generateJourneyReflectionQuestion({
        reference,
        passageText,
        translation,
        source,
        theme,
        explanation,
        ...(prevAnswer ? { previousAnswer: prevAnswer, previousQuestion: previous?.questions[0] } : {}),
      });
      setQuestion(q.question);
      setStarters(q.starters);
      setLoadingQuestion(false);
    } catch (e) {
      if (e instanceof GuestLimitError) {
        // The upsell modal already told them — fold back to the closed row
        // instead of leaving a bare "REFLECT" label with an empty error body.
        setOpen(false);
      } else {
        setError(e instanceof Error && e.message ? e.message : 'Couldn’t shape a question. Please try again.');
      }
      setLoadingQuestion(false);
    }
  }

  function begin() {
    Haptics.selectionAsync();
    setOpen(true);
    if (question) return;
    loadQuestion();
  }

  async function submit() {
    if (!question || submitting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const close = await generateJourneyReflectionClose({
        reference,
        passageText,
        translation,
        source,
        question,
        answer: answer.trim(),
      });
      setResponse(close);
      setSubmitted(true);
      onSave(question, answer.trim(), close);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      // GuestLimitError carries an empty message (the upsell modal already
      // showed) — keep the inline area quiet; the input and button remain.
      // Anything else gets a calm inline retry.
      if (!(e instanceof GuestLimitError)) {
        setSubmitError(e instanceof Error && e.message ? e.message : 'Couldn’t respond right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return <OptionRow p={p} icon="heart-outline" label="Reflect on this" onPress={begin} />;
  }

  return (
    <View>
      <SectionLabel p={p} label="REFLECT" />
      {loadingQuestion ? (
        <View style={styles.loadingRow}>
          <Text style={[styles.loadingText, { color: p.bone3 }]}>Shaping a question…</Text>
        </View>
      ) : error ? (
        <View>
          <WrapText text={error} style={[styles.blockError, { color: p.bone2 }]} />
          <Pressable onPress={loadQuestion} hitSlop={8} style={styles.retry}>
            <Text style={[styles.retryText, { color: p.gilt }]}>Try again</Text>
          </Pressable>
        </View>
      ) : question ? (
        <View style={styles.reflectItem}>
          <WrapText text={question} style={[styles.reflectQuestion, { color: p.bone }]} />

          {submitted ? (
            <WrapText text={answer.trim() || 'You sat quietly with this one.'} style={[styles.reflectAnswer, { color: p.gilt }]} />
          ) : (
            <>
              {/* Tappable beginnings — an honest low-cost first move ("Work,
                  mostly") instead of a blank box demanding an essay. A tap
                  seeds the input; typing anything hides them. */}
              {starters.length > 0 && !answer.trim() ? (
                <View style={styles.starterRow}>
                  {starters.map(s => (
                    <Pressable
                      key={s}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setAnswer(`${s} `);
                      }}
                      style={({ pressed }) => [
                        styles.starterChip,
                        { backgroundColor: p.field, borderColor: p.fieldBorder, opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Text style={[styles.starterText, { color: p.bone2 }]}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <TextInput
                value={answer}
                onChangeText={setAnswer}
                onFocus={onInputFocus}
                onBlur={onInputBlur}
                placeholder="Write your response…"
                placeholderTextColor={p.placeholder}
                selectionColor={p.gilt}
                multiline
                editable={!submitting}
                style={[styles.reflectInput, { color: p.gilt, backgroundColor: p.field, borderColor: p.fieldBorder }]}
                textAlignVertical="top"
              />
            </>
          )}

          {/* The companion's one line back — same type and ink as the question. */}
          {response && (
            <WrapText text={response} style={[styles.reflectResponse, { color: p.bone }]} containerStyle={styles.reflectResponseRow} />
          )}

          {submitted ? null : submitting ? (
            <View style={[styles.loadingRow, styles.reflectItem]}>
              <Text style={[styles.loadingText, { color: p.bone3 }]}>Reflecting with you…</Text>
            </View>
          ) : (
            <>
              {submitError ? (
                <WrapText text={submitError} style={[styles.blockError, { color: p.bone2 }]} />
              ) : null}
              <Pressable
                onPress={submit}
                style={({ pressed }) => [styles.softBtn, { backgroundColor: p.accentSoft, borderColor: p.accentBorder, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.softBtnText, { color: p.gilt }]}>Share reflection</Text>
              </Pressable>
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

function PrayBlock({
  p,
  theme,
  passageText,
  source,
  translation,
  existing,
  onSaved,
}: {
  p: Pal;
  theme: string;
  passageText: string;
  source?: ScriptureSourcePayload;
  translation: Translation;
  existing?: string;
  onSaved: (prayer: string) => void;
}) {
  // Seed from the saved prayer so a returning reader (or a re-read of a finished
  // plan) sees the same prayer they had, already open, with no new request.
  const [open, setOpen] = useState(!!existing);
  const [prayer, setPrayer] = useState<string | null>(existing ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pray() {
    Haptics.selectionAsync();
    setOpen(true);
    if (prayer || loading) return;
    setLoading(true);
    setError(null);
    try {
      const result = await generateQuickPrayer(
        `Help me take this to heart: ${theme}.`,
        passageText,
        source,
        translation,
      );
      onSaved(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPrayer(result);
    } catch (e) {
      if (e instanceof GuestLimitError) {
        // Upsell modal already showed — fold back to the closed row rather than
        // leaving "A PRAYER" with an empty error body.
        setOpen(false);
      } else {
        setError(e instanceof Error && e.message ? e.message : 'Couldn’t write a prayer right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return <OptionRow p={p} icon="moon-outline" label="Pray about this" onPress={pray} />;
  }

  return (
    <View>
      <SectionLabel p={p} label="A PRAYER" />
      {loading ? (
        <View style={styles.loadingRow}>
          <Text style={[styles.loadingText, { color: p.bone3 }]}>Writing a prayer…</Text>
        </View>
      ) : error ? (
        <View>
          <WrapText text={error} style={[styles.blockError, { color: p.bone2 }]} />
          <Pressable onPress={pray} hitSlop={8} style={styles.retry}>
            <Text style={[styles.retryText, { color: p.gilt }]}>Try again</Text>
          </Pressable>
        </View>
      ) : prayer ? (
        <WrapText text={prayer} style={[styles.prayer, { color: p.bone }]} />
      ) : null}
    </View>
  );
}

function OptionRow({ p, icon, label, onPress }: { p: Pal; icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.optionRow, { opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={17} color={p.gilt} />
      <Text style={[styles.optionText, { color: p.bone }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={p.bone4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollArea: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  missing: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18 },
  missingBack: { fontFamily: 'Newsreader_500Medium', fontSize: 16 },

  // The lamp — a small source casting a large, feathered glow downward over the
  // opening (light from above). The disc sits off the top so only its blurred
  // halo shows — a solid low-opacity circle reads as a hard ball.
  lamp: {
    position: 'absolute',
    top: -64,
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    shadowOpacity: 0.6,
    shadowRadius: 140,
    shadowOffset: { width: 0, height: 168 },
  },
  lampCore: {
    position: 'absolute',
    top: -48,
    alignSelf: 'center',
    width: 30,
    height: 30,
    borderRadius: 15,
    shadowOpacity: 0.8,
    shadowRadius: 84,
    shadowOffset: { width: 0, height: 150 },
  },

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
  menuTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 17, lineHeight: 23, letterSpacing: -0.1, textAlign: 'center', includeFontPadding: false, marginBottom: 20 },

  // The measure — serif day numerals pinned to a fine rule, each over a node.
  daysRow: { flexDirection: 'row', alignItems: 'flex-start', position: 'relative' },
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

  // Scripture
  passageWrap: { marginTop: 28, position: 'relative' },
  passage: {
    // Matches the Bible reader's default (fontSize 20, lineSpacing 12 → 32).
    fontFamily: 'Newsreader_400Regular',
    fontSize: 20,
    lineHeight: 32,
  },
  // The drop cap is absolutely positioned so its 46px glyph can't stretch line 1
  // (lineHeight is a floor on iOS — an inline big glyph always forces its row
  // taller). It overlays the top-left; the body reserves room with leading
  // em-spaces. `top` nudges it onto the first line's baseline.
  versalLayer: {
    position: 'absolute',
    left: 0,
    top: -10,
  },
  versalLead: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 20,
    lineHeight: 46,
  },
  versal: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 46,
    lineHeight: 46,
  },
  verseNum: { fontFamily: 'Newsreader_500Medium', fontSize: 12.5, letterSpacing: 0.3 },
  passageError: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 16, lineHeight: 24 },

  // Printer's ornament
  ornament: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 26 },
  ornRule: { width: 28, height: StyleSheet.hairlineWidth },
  ornLozenge: { width: 6, height: 6, borderWidth: 1, transform: [{ rotate: '45deg' }] },

  // Read the full chapter
  readerLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 20 },
  readerLinkText: { fontFamily: 'Newsreader_500Medium', fontSize: 13, letterSpacing: 0.3 },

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

  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  optionText: { flex: 1, fontFamily: 'Newsreader_400Regular', fontSize: 20, letterSpacing: 0.1 },

  reflectItem: { marginTop: 18 },
  reflectQuestion: { fontFamily: 'Newsreader_500Medium', fontSize: 17.5, lineHeight: 26 },
  reflectInput: {
    minHeight: 88,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17.5,
    lineHeight: 26,
  },
  // Full-width so it reads as the answer field's own "send", aligned to the input
  // above it — not an orphaned little pill floating left of the centered day CTA.
  softBtn: {
    alignSelf: 'stretch',
    marginTop: 16,
    height: 50,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  softBtnText: { fontFamily: 'Newsreader_500Medium', fontSize: 15.5, letterSpacing: 0.3 },
  prayer: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 29, marginTop: 16 },

  // The reader's saved answer, shown read-only once they've shared it.
  reflectAnswer: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 26, marginTop: 12 },
  // Tappable answer beginnings between the question and the input.
  starterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  starterChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 17,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  starterText: { fontFamily: 'Newsreader_400Regular', fontSize: 14.5, includeFontPadding: false },
  // The companion's one line back — same type as the question above it.
  // Margin lives on the row (reflectResponseRow), not the per-word <Text> — else it
  // would multiply across every wrapped line.
  reflectResponse: { fontFamily: 'Newsreader_500Medium', fontSize: 17.5, lineHeight: 26 },
  reflectResponseRow: { marginTop: 16 },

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
});
