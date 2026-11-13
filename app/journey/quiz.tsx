import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  FadeInRight,
  FadeOutLeft,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import WrapText from '@/components/WrapText';
import { Colors } from '@/constants/Colors';
import { BIBLE_BOOKS, BIBLE_TRANSLATIONS } from '@/constants/BibleBooks';
import { READING_PATH } from '@/constants/bookJourneys/path';
import { QUIZZES } from '@/constants/bookJourneys/quizzes';
import type { QuizCard, QuizContent, VerseRef } from '@/constants/bookJourneys/specials';
import { fetchPassageVerses, getCachedPassageVerses } from '@/lib/bibleApi';
import { useRoadStops } from '@/lib/journey/roadStops';
import { useRoadStopActions } from '@/lib/journey/useRoadStopActions';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useTranslation } from '@/lib/useTranslation';
import { setPersonProperties, track } from '@/lib/analytics';
import { NativeTabBar } from '@/modules/liquid-glass';

// ─────────────────────────────────────────────────────────────────────────────
// A road quiz (ROAD.md "Quizzes"): a 90-second game after a chapter, never
// homework. One card at a time, big tiles to tap, a bar that fills as you go
// (no "2 of 5", no score, no lives, no clock). A right answer lands with a
// bronze tile and a "Yes!"; a wrong one only turns the card over: the right
// tile lights up and the same panel shows what really happened, with the
// verse in the reader's own translation. Every quiz ends on a twist card, then
// a small celebration and back to the road. The X leaves at any point with no
// penalty.
// ─────────────────────────────────────────────────────────────────────────────

type PromptLook = 'scene' | 'speech' | 'text' | 'postcard';
type OptionsLook = 'list' | 'pair' | 'boxes';
type Look = { prompt: PromptLook; options: OptionsLook; route?: boolean };

// How each quiz plays (ROAD.md's mechanic, as taps).
const LOOKS: Record<string, Look> = {
  'mark:2:quiz': { prompt: 'scene', options: 'list' },
  // Drag onto a box → tap the box; every box fills as the miracles land.
  'mark:6:quiz': { prompt: 'scene', options: 'boxes' },
  'mark:8:quiz': { prompt: 'speech', options: 'list' },
  'mark:12:quiz': { prompt: 'scene', options: 'list' },
  // Swipe old or new → two big tiles side by side.
  'acts:5:quiz': { prompt: 'scene', options: 'pair' },
  'acts:12:quiz': { prompt: 'text', options: 'list' },
  // Tap the city: the cities collect into Paul's route for the twist.
  'acts:20:quiz': { prompt: 'postcard', options: 'list', route: true },
  'acts:26:quiz': { prompt: 'speech', options: 'list' },
};
const DEFAULT_LOOK: Look = { prompt: 'scene', options: 'list' };

const RIGHT_LINES = ['Yes!', 'Exactly.', 'Spot on.', 'That’s it.', 'You got it.'];
const EASE = Easing.out(Easing.cubic);

type Pal = {
  bg: readonly [string, string, string];
  bgFlat: string;
  card: string;
  ink: string;
  ink2: string;
  ink3: string;
  gilt: string;
  giltSoft: string;
  giltLine: string;
  track: string;
  tileFace: string;
  tileEdge: string;
  tileBorder: string;
  rightFace: string;
  rightEdge: string;
  rightInk: string;
  rightSheet: string;
  cta: string;
  ctaEdge: string;
  onCta: string;
  seal: readonly [string, string, string];
  onSeal: string;
  glow: string;
  shadow: string;
  bubble: string;
  statusBar: 'light' | 'dark';
};

const palette: Record<'light' | 'dark', Pal> = {
  light: {
    bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'],
    bgFlat: '#FBF5EC',
    card: '#FFFCF6',
    ink: '#2A1B10',
    ink2: '#5A4632',
    ink3: '#8A7156',
    gilt: Colors.light.journeyGilt,
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    giltLine: 'rgba(168, 102, 42, 0.22)',
    track: 'rgba(168, 102, 42, 0.14)',
    tileFace: '#FFFCF6',
    tileEdge: '#E6D5BC',
    tileBorder: 'rgba(168, 102, 42, 0.26)',
    rightFace: '#F3E2C4',
    rightEdge: '#C9A066',
    rightInk: '#5C3A12',
    rightSheet: '#FCF1DF',
    cta: '#BC7148',
    ctaEdge: '#94532E',
    onCta: '#FCF6EC',
    seal: ['#D8814A', '#C56A30', '#AC551E'],
    onSeal: '#FFF7EE',
    glow: '#F2C277',
    shadow: '#7A4E22',
    bubble: '#F1E6D4',
    statusBar: 'dark',
  },
  dark: {
    bg: ['#171513', '#141210', '#111010'],
    bgFlat: '#131211',
    card: '#232120',
    ink: '#F7F2E8',
    ink2: '#E4DDD0',
    ink3: '#C2BAAA',
    gilt: Colors.dark.journeyGilt,
    giltSoft: 'rgba(224, 178, 110, 0.42)',
    giltLine: 'rgba(224, 178, 110, 0.2)',
    track: 'rgba(242, 235, 221, 0.12)',
    tileFace: '#252321',
    tileEdge: '#0C0B0A',
    tileBorder: 'rgba(224, 178, 110, 0.24)',
    rightFace: '#4A3820',
    rightEdge: '#2A1E0F',
    rightInk: '#F6E2BE',
    rightSheet: '#2C261F',
    cta: '#EFE4D2',
    ctaEdge: '#B8AA92',
    onCta: '#1D1206',
    seal: ['#E5AC72', '#D6935C', '#BC7844'],
    onSeal: '#1D1206',
    glow: '#E8A75C',
    shadow: '#000000',
    bubble: '#2E2B28',
    statusBar: 'light',
  },
};

type Phase = { kind: 'intro' } | { kind: 'card'; index: number } | { kind: 'twist' } | { kind: 'done' };

const verseKey = (r: VerseRef) => `${r.bookId}:${r.chapter}:${r.verse}`;
const bookName = (id: string) => BIBLE_BOOKS.find(b => b.id === id)?.name ?? id;

// "MARK 1–2", from the path's stop. A quiz shows as "Quick quiz" and the
// chapters it covers; its own name (Power match, Rumor mill…) stays in the
// content but isn't shown, since a new name each time read as a new game.
function quizCovers(key: string): string {
  const [sectionKey, after] = key.split(':');
  const section = READING_PATH.find(s => s.key === sectionKey);
  const special = section?.specials.find(sp => sp.kind === 'quiz' && String(sp.afterChapter) === after);
  return special && special.kind === 'quiz' ? special.covers.toUpperCase() : '';
}

export default function RoadQuizScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const quiz: QuizContent | undefined = key ? QUIZZES[key] : undefined;
  const look = (key && LOOKS[key]) || DEFAULT_LOOK;
  const [translation] = useTranslation();
  const { stops } = useRoadStops();
  const { markDone } = useRoadStopActions();
  // A replay is still a replay if the store lands after the first render.
  const replay = useRef(false);
  if (key && stops.done[key]) replay.current = true;

  const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
  const [picked, setPicked] = useState<number | null>(null);
  const [twistShown, setTwistShown] = useState(false);
  // Power match: the boxes filled so far. Map: the cities so far, in order.
  const [filled, setFilled] = useState<number[]>([]);
  const [route, setRoute] = useState<string[]>([]);

  // Hide the tab bar while playing (the tab screens restore it).
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    }, []),
  );

  // Every verse the quiz will show, fetched up front so each reveal is instant.
  const [verses, setVerses] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!quiz) return;
    let cancelled = false;
    const refs = [...quiz.cards.map(c => c.ref), quiz.twist.ref];
    for (const ref of refs) {
      const k = verseKey(ref);
      const cached = getCachedPassageVerses(ref.bookId, ref.chapter, ref.verse, ref.verse, translation);
      if (cached?.length) {
        setVerses(v => (v[k] ? v : { ...v, [k]: cached.map(x => x.text.trim()).join(' ') }));
        continue;
      }
      fetchPassageVerses(ref.bookId, ref.chapter, ref.verse, ref.verse, translation)
        .then(list => {
          if (!cancelled && list.length) setVerses(v => ({ ...v, [k]: list.map(x => x.text.trim()).join(' ') }));
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [quiz, translation]);

  const translationLabel = BIBLE_TRANSLATIONS.find(t => t.value === translation)?.label ?? '';
  const verseFor = (ref: VerseRef) => ({
    text: verses[verseKey(ref)] ?? null,
    label: `${bookName(ref.bookId)} ${ref.chapter}:${ref.verse}${translationLabel ? ` · ${translationLabel}` : ''}`.toUpperCase(),
  });

  // The bar: one step per card and one for the twist.
  const steps = quiz ? quiz.cards.length + 1 : 1;
  const answered =
    phase.kind === 'card' ? phase.index + (picked != null ? 1 : 0)
      : phase.kind === 'twist' ? steps - 1 + (twistShown ? 1 : 0)
        : phase.kind === 'done' ? steps : 0;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(answered / steps, { damping: 18, stiffness: 160 });
  }, [answered, steps, progress]);

  // Leaving early is free; only the analytics note where.
  const leave = useCallback(() => {
    if (key && phase.kind !== 'done') {
      track('road_quiz_left', {
        stop_key: key,
        card_index: phase.kind === 'intro' ? 0 : phase.kind === 'card' ? phase.index + 1 : steps,
      });
    }
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, [key, phase, steps, router]);
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leaveRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  function start() {
    if (!quiz || !key) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    track('road_quiz_started', { stop_key: key });
    setPhase({ kind: 'card', index: 0 });
  }

  function answer(card: QuizCard, i: number) {
    if (picked != null || !key) return;
    setPicked(i);
    track('road_quiz_answered', {
      stop_key: key,
      card_index: phase.kind === 'card' ? phase.index + 1 : 0,
      correct: i === card.answer,
    });
    if (i === card.answer) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // The right box fills and the right city joins the route either way: a
    // wrong tap only turns the card over, it never costs anything.
    if (look.options === 'boxes') setFilled(f => (f.includes(card.answer) ? f : [...f, card.answer]));
    if (look.route) setRoute(r => [...r, card.options[card.answer]]);
  }

  function next() {
    if (!quiz || phase.kind !== 'card') return;
    Haptics.selectionAsync();
    setPicked(null);
    if (phase.index + 1 < quiz.cards.length) setPhase({ kind: 'card', index: phase.index + 1 });
    else setPhase({ kind: 'twist' });
  }

  function showTwist() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTwistShown(true);
  }

  function finish() {
    if (!key) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void markDone(key).catch(() => {});
    track('road_quiz_completed', { stop_key: key, replay: replay.current });
    setPersonProperties({ road_stops_done: Object.keys({ ...stops.done, [key]: 1 }).length });
    setPhase({ kind: 'done' });
  }

  if (!quiz || !key) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bgFlat }]}>
        <StatusBar style={p.statusBar} />
        <Text style={[styles.missing, { color: p.ink2 }]}>This quiz isn’t ready yet.</Text>
        <Pressable onPress={leave} hitSlop={10}>
          <Text style={[styles.missingBack, { color: p.gilt }]}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const card = phase.kind === 'card' ? quiz.cards[phase.index] : null;

  return (
    <View style={[styles.root, { backgroundColor: p.bgFlat }]}>
      <StatusBar style={p.statusBar} />
      <LinearGradient colors={p.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />

      {/* Top: leave, and the bar that fills as you go. */}
      {phase.kind !== 'done' ? (
        <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={leave} hitSlop={14} style={({ pressed }) => [styles.close, { opacity: pressed ? 0.4 : 1 }]}>
            <Feather name="x" size={24} color={p.gilt} />
          </Pressable>
          <ProgressBar progress={progress} p={p} />
        </View>
      ) : null}

      {phase.kind === 'intro' ? (
        <Animated.View key="intro" entering={FadeIn.duration(320)} exiting={FadeOutLeft.duration(180)} style={[styles.body, styles.introBody]}>
          <View style={styles.introMedal}>
            <SoftGlow size={200} color={p.glow} opacity={0.5} id="quiz-intro-glow" />
            <View style={[styles.introLozenge, { backgroundColor: p.card, borderColor: p.gilt, shadowColor: p.shadow }]} />
            <Text style={[styles.introGlyph, { color: p.gilt }]}>?</Text>
          </View>
          <Text style={[styles.eyebrow, { color: p.gilt }]}>{quizCovers(key)}</Text>
          <WrapText text="Quick quiz" style={[styles.introTitle, { color: p.ink }]} />
          <WrapText text={quiz.intro} style={[styles.introText, { color: p.ink2 }]} />
        </Animated.View>
      ) : null}

      {card && phase.kind === 'card' ? (
        <Animated.View
          key={`card-${phase.index}`}
          entering={FadeInRight.duration(280).easing(EASE)}
          exiting={FadeOutLeft.duration(160)}
          style={styles.body}
        >
          <Prompt text={card.prompt} look={look.prompt} p={p} />
          <Options card={card} look={look.options} picked={picked} filled={filled} p={p} onPick={i => answer(card, i)} />
        </Animated.View>
      ) : null}

      {phase.kind === 'twist' ? (
        <Animated.View key="twist" entering={FadeInRight.duration(280).easing(EASE)} exiting={FadeOutLeft.duration(160)} style={styles.body}>
          <Twist
            quiz={quiz}
            look={look}
            shown={twistShown}
            verse={verseFor(quiz.twist.ref)}
            route={route}
            p={p}
          />
        </Animated.View>
      ) : null}

      {phase.kind === 'done' ? <Done covers={quizCovers(key)} p={p} insetsBottom={insets.bottom} onBack={leave} /> : null}

      {/* The bottom action: start, or show the twist, or finish. A card's own
          Continue lives in its feedback panel. */}
      {phase.kind === 'intro' ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
          <Cta label="Let’s play" onPress={start} p={p} />
        </View>
      ) : phase.kind === 'twist' ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
          <Cta label={twistShown ? 'Finish' : 'Show me'} onPress={twistShown ? finish : showTwist} p={p} />
        </View>
      ) : null}

      {card && picked != null ? (
        <Feedback
          key={`fb-${phase.kind === 'card' ? phase.index : 0}`}
          right={picked === card.answer}
          headline={picked === card.answer ? RIGHT_LINES[(phase.kind === 'card' ? phase.index : 0) % RIGHT_LINES.length] : 'Here’s what happened'}
          reveal={card.reveal}
          verse={verseFor(card.ref)}
          p={p}
          insetsBottom={insets.bottom}
          onContinue={next}
        />
      ) : null}
    </View>
  );
}

// A soft pool of warm light behind the medallion, the seal and the twist: a
// radial fade to nothing, never a hard disc.
function SoftGlow({ size, color, opacity, id, style }: { size: number; color: string; opacity: number; id: string; style?: object }) {
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

// ── The bar ─────────────────────────────────────────────────────────────────
function ProgressBar({ progress, p }: { progress: SharedValue<number>; p: Pal }) {
  const [w, setW] = useState(0);
  const fill = useAnimatedStyle(() => ({ width: Math.max(0, Math.min(1, progress.value)) * w }));
  return (
    <View style={[styles.track, { backgroundColor: p.track }]} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.trackFill, { backgroundColor: p.cta }, fill]}>
        <View style={styles.trackShine} />
      </Animated.View>
    </View>
  );
}

// ── The card's prompt, dressed for the game ─────────────────────────────────
function Prompt({ text, look, p }: { text: string; look: PromptLook; p: Pal }) {
  if (look === 'speech' || look === 'text') {
    const sms = look === 'text';
    return (
      <View style={styles.promptWrap}>
        <Text style={[styles.promptCue, { color: p.ink3 }]}>{sms ? 'NEW MESSAGE' : 'WHO SAID IT?'}</Text>
        <View style={[styles.bubble, sms ? styles.bubbleSms : styles.bubbleSpeech, { backgroundColor: p.bubble }]}>
          <WrapText text={sms ? text : `“${text}”`} style={[sms ? styles.smsText : styles.speechText, { color: p.ink }]} />
        </View>
        <View style={[sms ? styles.smsTail : styles.speechTail, { backgroundColor: p.bubble }]} />
      </View>
    );
  }
  if (look === 'postcard') {
    return (
      <View style={styles.promptWrap}>
        <View style={[styles.postcard, { backgroundColor: p.card, borderColor: p.giltLine, shadowColor: p.shadow }]}>
          <View style={styles.postcardHead}>
            <Text style={[styles.promptCue, { color: p.ink3, marginBottom: 0 }]}>POSTCARD FROM PAUL</Text>
            <View style={[styles.stamp, { borderColor: p.giltSoft }]}>
              <Ionicons name="boat-outline" size={16} color={p.gilt} />
            </View>
          </View>
          <WrapText text={text} style={[styles.postcardText, { color: p.ink }]} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.promptWrap}>
      <WrapText text={text} style={[styles.sceneText, { color: p.ink }]} />
    </View>
  );
}

// ── The tiles ───────────────────────────────────────────────────────────────
function Options({
  card,
  look,
  picked,
  filled,
  p,
  onPick,
}: {
  card: QuizCard;
  look: OptionsLook;
  picked: number | null;
  filled: number[];
  p: Pal;
  onPick: (i: number) => void;
}) {
  const state = (i: number): TileState =>
    picked == null ? 'idle'
      : i === card.answer ? 'right'
        : i === picked ? 'wrong'
          : 'other';
  if (look === 'pair') {
    return (
      <View style={styles.pairRow}>
        {card.options.map((o, i) => (
          <Tile key={i} label={o} state={state(i)} p={p} onPress={() => onPick(i)} tall style={styles.pairTile} />
        ))}
      </View>
    );
  }
  if (look === 'boxes') {
    return (
      <>
        <View style={styles.boxGrid}>
          {card.options.map((o, i) => (
            <Tile key={i} label={o} state={state(i)} p={p} onPress={() => onPick(i)} style={styles.boxTile} />
          ))}
        </View>
        <Shelf labels={card.options} filled={filled} p={p} />
      </>
    );
  }
  return (
    <View style={styles.list}>
      {card.options.map((o, i) => (
        <Tile key={i} label={o} state={state(i)} p={p} onPress={() => onPick(i)} />
      ))}
    </View>
  );
}

type TileState = 'idle' | 'right' | 'wrong' | 'other';

// Power match's tally, apart from the tiles: one small lozenge per box that
// lights gilt (with a pop) once a miracle has landed in it.
function Shelf({ labels, filled, p }: { labels: string[]; filled: number[]; p: Pal }) {
  return (
    <View style={[styles.shelf, { borderTopColor: p.giltLine }]}>
      <Text style={[styles.shelfCue, { color: p.ink3 }]}>OVERPOWERED SO FAR</Text>
      <View style={styles.shelfRow}>
        {labels.map((label, i) => (
          <ShelfChip key={label} label={label} lit={filled.includes(i)} p={p} />
        ))}
      </View>
    </View>
  );
}

function ShelfChip({ label, lit, p }: { label: string; lit: boolean; p: Pal }) {
  const pop = useSharedValue(1);
  const was = useRef(lit);
  useEffect(() => {
    if (lit && !was.current) pop.value = withSequence(withTiming(1.5, { duration: 140 }), withSpring(1, { damping: 8, stiffness: 200 }));
    was.current = lit;
  }, [lit, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: '45deg' }, { scale: pop.value }] }));
  return (
    <View style={styles.shelfChip}>
      <Animated.View
        style={[styles.shelfGem, lit ? { backgroundColor: p.gilt, borderColor: p.gilt } : { borderColor: p.giltSoft }, style]}
      />
      <Text style={[styles.shelfLabel, { color: lit ? p.ink : p.ink3 }]}>{label}</Text>
    </View>
  );
}

// A tile sits on its own edge, like a key: pressing sinks it in. Right lands
// bronze with a small pop; the wrong pick gives a gentle shake and steps back.
function Tile({
  label,
  state,
  p,
  onPress,
  tall = false,
  style,
}: {
  label: string;
  state: TileState;
  p: Pal;
  onPress: () => void;
  tall?: boolean;
  style?: object;
}) {
  const pop = useSharedValue(1);
  const shake = useSharedValue(0);
  const prev = useRef(state);
  useEffect(() => {
    if (prev.current === state) return;
    prev.current = state;
    if (state === 'right') pop.value = withSequence(withTiming(1.05, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 220 }));
    if (state === 'wrong') {
      shake.value = withSequence(
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 70 }),
        withTiming(-5, { duration: 70 }),
        withTiming(4, { duration: 60 }),
        withTiming(0, { duration: 50 }),
      );
    }
  }, [state, pop, shake]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }, { scale: pop.value }] }));

  const right = state === 'right';
  const dim = state === 'other' || state === 'wrong';
  const locked = state === 'right' || state === 'wrong' || state === 'other';
  const face = right ? p.rightFace : p.tileFace;
  const edge = right ? p.rightEdge : p.tileEdge;
  const border = right ? p.gilt : p.tileBorder;
  const ink = right ? p.rightInk : p.ink;

  return (
    <Animated.View style={[motion, { opacity: dim ? 0.5 : 1 }, style]}>
      <Pressable
        onPress={onPress}
        disabled={locked}
        onPressIn={() => { if (!locked) Haptics.selectionAsync(); }}
        style={[styles.tileEdge, { backgroundColor: edge }]}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.tileFace,
              tall && styles.tileTall,
              { backgroundColor: face, borderColor: border, transform: [{ translateY: pressed && !locked ? 3 : 0 }] },
            ]}
          >
            <WrapText text={label} style={[styles.tileText, { color: ink }]} />
            {right ? (
              <View style={[styles.tileCheck, { backgroundColor: p.gilt }]}>
                <Feather name="check" size={11} color={p.card} />
              </View>
            ) : null}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

// ── The panel after an answer ───────────────────────────────────────────────
function Feedback({
  right,
  headline,
  reveal,
  verse,
  p,
  insetsBottom,
  onContinue,
}: {
  right: boolean;
  headline: string;
  reveal: string;
  verse: { text: string | null; label: string };
  p: Pal;
  insetsBottom: number;
  onContinue: () => void;
}) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(right ? 140 : 380, withSpring(1, { damping: 22, stiffness: 240, mass: 0.9 }));
  }, [right, v]);
  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - v.value) * 420 }],
  }));
  return (
    <>
      {/* A right answer gets a warm panel and a terracotta "Yes!"; a wrong one
          a plain one that simply tells the story. */}
      <Animated.View
        style={[
          styles.sheet,
          { backgroundColor: right ? p.rightSheet : p.card, borderColor: p.giltLine, shadowColor: p.shadow, paddingBottom: insetsBottom + 18 },
          sheet,
        ]}
      >
        <View style={styles.sheetHead}>
          <View style={[styles.sheetMedal, { backgroundColor: right ? p.cta : 'transparent', borderColor: right ? p.cta : p.giltSoft }]}>
            {right ? <Feather name="check" size={16} color={p.onCta} /> : <Ionicons name="book-outline" size={15} color={p.gilt} />}
          </View>
          <Text style={[styles.sheetHeadline, { color: right ? p.cta : p.ink2 }]}>{headline}</Text>
        </View>
        <WrapText text={reveal} style={[styles.sheetReveal, { color: p.ink }]} />
        {/* A wrong answer turns the card over to the real verse (ROAD.md); a
            right one keeps the panel light, with the verse one tap away. */}
        <VerseQuote verse={verse} p={p} collapsed={right} />
        <Cta label="Continue" onPress={onContinue} p={p} style={styles.sheetCta} />
      </Animated.View>
    </>
  );
}

// The real verse, in the reader's translation, under a gilt rule. Collapsed,
// it's just its reference with a chevron; a tap opens it in place.
function VerseQuote({
  verse,
  p,
  collapsed = false,
  centered = false,
}: {
  verse: { text: string | null; label: string };
  p: Pal;
  collapsed?: boolean;
  centered?: boolean;
}) {
  const [open, setOpen] = useState(!collapsed);
  if (!open) {
    return (
      <Pressable
        onPress={() => { Haptics.selectionAsync(); setOpen(true); }}
        hitSlop={10}
        style={({ pressed }) => [styles.verseToggle, centered && { alignSelf: 'center' }, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Text style={[styles.verseLabel, styles.verseToggleText, { color: p.gilt }]}>{`READ ${verse.label}`}</Text>
        <Feather name="chevron-down" size={13} color={p.gilt} />
      </Pressable>
    );
  }
  return (
    <View style={[styles.verse, { borderLeftColor: p.giltSoft }]}>
      {verse.text ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <WrapText text={verse.text} style={[styles.verseText, { color: p.ink }]} />
        </Animated.View>
      ) : null}
      <Text style={[styles.verseLabel, { color: p.gilt }]}>{verse.label}</Text>
    </View>
  );
}

// ── The twist: the last card, the "oh" ─────────────────────────────────────
function Twist({
  quiz,
  look,
  shown,
  verse,
  route,
  p,
}: {
  quiz: QuizContent;
  look: Look;
  shown: boolean;
  verse: { text: string | null; label: string };
  route: string[];
  p: Pal;
}) {
  const powers = look.options === 'boxes' ? quiz.cards[0]?.options ?? [] : [];
  return (
    <View style={styles.twist}>
      <Text style={[styles.eyebrow, { color: p.gilt }]}>ONE LAST THING</Text>
      <WrapText text={quiz.twist.prompt} style={[styles.twistPrompt, { color: p.ink }]} />

      {powers.length ? (
        <View style={[styles.boxGrid, styles.twistBoxes]}>
          {powers.map((o, i) => (
            <Animated.View key={o} entering={FadeIn.delay(160 + i * 110).duration(260)} style={styles.boxTile}>
              <View style={[styles.tileEdge, { backgroundColor: p.rightEdge }]}>
                <View style={[styles.tileFace, { backgroundColor: p.rightFace, borderColor: p.gilt }]}>
                  <WrapText text={o} style={[styles.tileText, { color: p.rightInk }]} />
                  <View style={[styles.tileCheck, { backgroundColor: p.gilt }]}>
                    <Feather name="check" size={11} color={p.card} />
                  </View>
                </View>
              </View>
            </Animated.View>
          ))}
        </View>
      ) : null}

      {look.route && route.length ? (
        <View style={styles.route}>
          {route.map((city, i) => (
            <Animated.View key={`${city}-${i}`} entering={FadeIn.delay(160 + i * 160).duration(280)} style={styles.routeStop}>
              {i > 0 ? (
                <View style={styles.routeDots}>
                  {[0, 1, 2].map(d => <View key={d} style={[styles.routeDot, { backgroundColor: p.giltSoft }]} />)}
                </View>
              ) : null}
              <View style={styles.routeRow}>
                <View style={[styles.routePin, { backgroundColor: p.gilt }]} />
                <Text style={[styles.routeCity, { color: p.ink }]}>{city}</Text>
              </View>
            </Animated.View>
          ))}
        </View>
      ) : null}

      {shown ? (
        // The punchline, centred under the line it answers; the verse is one
        // tap away, as on a right answer, so the end isn't a wall of text.
        <Animated.View entering={FadeIn.duration(320)} style={styles.twistReveal}>
          <WrapText text={quiz.twist.reveal} style={[styles.twistRevealText, { color: p.ink2 }]} />
          <View style={styles.twistVerse}>
            <VerseQuote verse={verse} p={p} collapsed centered />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

// ── Done: a seal, a burst of gilt lozenges, back to the road ───────────────
function Done({ covers, p, insetsBottom, onBack }: { covers: string; p: Pal; insetsBottom: number; onBack: () => void }) {
  const seal = useSharedValue(0);
  const ring = useSharedValue(0);
  const text = useSharedValue(0);
  useEffect(() => {
    seal.value = withDelay(60, withSpring(1, { damping: 11, stiffness: 150, mass: 0.55 }));
    ring.value = withDelay(160, withTiming(1, { duration: 900, easing: EASE }));
    text.value = withDelay(320, withTiming(1, { duration: 420, easing: EASE }));
    const t = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid), 120);
    return () => clearTimeout(t);
  }, [seal, ring, text]);
  const sealStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + 0.6 * seal.value }], opacity: Math.min(1, seal.value * 2) }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + 0.9 * ring.value }], opacity: 0.8 * (1 - ring.value) }));
  const textStyle = useAnimatedStyle(() => ({ opacity: text.value, transform: [{ translateY: (1 - text.value) * 12 }] }));
  return (
    <View style={[styles.done, { paddingBottom: insetsBottom + 18 }]}>
      <View style={styles.doneCenter}>
        <View style={styles.doneMedalWrap}>
          <SoftGlow size={300} color={p.glow} opacity={0.55} id="quiz-done-glow" />
          {Array.from({ length: 12 }, (_, i) => <Spark key={i} i={i} p={p} />)}
          <Animated.View style={[styles.doneRing, { borderColor: p.gilt }, ringStyle]} pointerEvents="none" />
          <Animated.View style={[styles.doneSeal, { shadowColor: p.shadow }, sealStyle]}>
            <View style={styles.doneSealClip}>
              <LinearGradient colors={p.seal} style={StyleSheet.absoluteFill} />
            </View>
            <Feather name="check" size={46} color={p.onSeal} />
          </Animated.View>
        </View>
        <Animated.View style={[styles.doneText, textStyle]}>
          <Text style={[styles.eyebrow, { color: p.gilt }]}>{covers}</Text>
          <Text style={[styles.doneTitle, { color: p.ink }]}>Quiz complete</Text>
        </Animated.View>
      </View>
      <Cta label="Back to the road" onPress={onBack} p={p} />
    </View>
  );
}

// One gilt lozenge flying out of the seal.
function Spark({ i, p }: { i: number; p: Pal }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(120 + (i % 3) * 30, withTiming(1, { duration: 760, easing: Easing.out(Easing.quad) }));
  }, [i, v]);
  const angle = (i / 12) * Math.PI * 2 + (i % 2 ? 0.18 : 0);
  const dist = 92 + (i % 3) * 18;
  const style = useAnimatedStyle(() => ({
    opacity: v.value < 0.15 ? v.value / 0.15 : 1 - (v.value - 0.15) / 0.85,
    transform: [
      { translateX: Math.cos(angle) * dist * v.value },
      { translateY: Math.sin(angle) * dist * v.value },
      { rotate: '45deg' },
      { scale: 1 - 0.4 * v.value },
    ],
  }));
  return <Animated.View pointerEvents="none" style={[styles.spark, { backgroundColor: i % 3 === 0 ? p.cta : p.gilt }, style]} />;
}

// ── The one big button: a solid key on its own edge ────────────────────────
function Cta({ label, onPress, p, style }: { label: string; onPress: () => void; p: Pal; style?: object }) {
  return (
    <Pressable onPress={onPress} style={[styles.ctaEdge, { backgroundColor: p.ctaEdge }, style]}>
      {({ pressed }) => (
        <View style={[styles.ctaFace, { backgroundColor: p.cta, transform: [{ translateY: pressed ? 3 : 0 }] }]}>
          <Text style={[styles.ctaText, { color: p.onCta }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  missing: { fontFamily: 'Newsreader_400Regular', fontSize: 18 },
  missingBack: { fontFamily: 'Newsreader_500Medium', fontSize: 16, marginTop: 14 },

  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 14 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginLeft: -4 },
  track: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  trackFill: { height: 12, borderRadius: 6 },
  trackShine: { position: 'absolute', top: 3, left: 8, right: 8, height: 3, borderRadius: 2, backgroundColor: 'rgba(255, 250, 240, 0.4)' },

  body: { flex: 1, paddingHorizontal: 24, paddingTop: 28 },
  introBody: { justifyContent: 'center', paddingBottom: 80 },
  eyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 2.6,
    textAlign: 'center',
  },
  introMedal: { alignSelf: 'center', width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  introLozenge: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 10,
    borderWidth: 1.5,
    transform: [{ rotate: '45deg' }],
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  introGlyph: { fontFamily: 'Newsreader_500Medium_Italic', fontSize: 34, includeFontPadding: false, marginTop: -2 },
  introTitle: { fontFamily: 'Newsreader_400Regular', fontSize: 40, lineHeight: 46, textAlign: 'center', marginTop: 14, alignSelf: 'stretch' },
  introText: { fontFamily: 'Newsreader_400Regular', fontSize: 18, lineHeight: 28, textAlign: 'center', marginTop: 16, alignSelf: 'stretch' },

  promptWrap: { minHeight: 150, justifyContent: 'center', marginBottom: 22 },
  promptCue: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4, marginBottom: 12 },
  sceneText: { fontFamily: 'Newsreader_400Regular', fontSize: 24, lineHeight: 33 },
  bubble: { paddingHorizontal: 20, paddingVertical: 16, borderRadius: 22 },
  bubbleSpeech: { alignSelf: 'stretch' },
  bubbleSms: { alignSelf: 'flex-start', maxWidth: '88%', borderBottomLeftRadius: 6 },
  speechText: { fontFamily: 'Newsreader_400Regular', fontSize: 22, lineHeight: 31 },
  smsText: { fontFamily: 'Newsreader_400Regular', fontSize: 20, lineHeight: 28 },
  speechTail: { width: 18, height: 18, marginLeft: 34, marginTop: -10, transform: [{ rotate: '45deg' }], borderRadius: 3 },
  smsTail: { width: 0, height: 0 },
  postcard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
    transform: [{ rotate: '-1.2deg' }],
  },
  postcardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  stamp: { width: 34, height: 40, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  postcardText: { fontFamily: 'Newsreader_400Regular', fontSize: 21, lineHeight: 30 },

  list: { gap: 12 },
  pairRow: { flexDirection: 'row', gap: 12 },
  pairTile: { flex: 1 },
  boxGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  boxTile: { width: '31%' },
  shelf: { marginTop: 26, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  shelfCue: { fontFamily: 'Newsreader_500Medium', fontSize: 10, letterSpacing: 2.2 },
  shelfRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 12 },
  shelfChip: { alignItems: 'center', gap: 7 },
  shelfGem: { width: 11, height: 11, borderRadius: 2, borderWidth: 1.5 },
  shelfLabel: { fontFamily: 'Newsreader_400Regular', fontSize: 13 },
  tileEdge: { borderRadius: 16, paddingBottom: 4 },
  tileFace: {
    borderRadius: 16,
    borderWidth: 1.5,
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTall: { minHeight: 120 },
  tileText: { fontFamily: 'Newsreader_500Medium', fontSize: 17, lineHeight: 23, textAlign: 'center', alignSelf: 'stretch' },
  tileCheck: { position: 'absolute', top: -7, right: -7, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: 'rgba(255, 252, 246, 0.9)', alignItems: 'center', justifyContent: 'center' },

  footer: { paddingHorizontal: 24, paddingTop: 12 },
  ctaEdge: { borderRadius: 18, paddingBottom: 4 },
  ctaFace: { borderRadius: 18, height: 56, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: 'Newsreader_500Medium', fontSize: 19, letterSpacing: 0.2 },

  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingTop: 22,
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetMedal: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  sheetHeadline: { fontFamily: 'Newsreader_500Medium', fontSize: 22 },
  sheetReveal: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 26, marginTop: 14 },
  sheetCta: { marginTop: 20 },
  verse: { borderLeftWidth: 2, paddingLeft: 14, marginTop: 14 },
  // Upright, like the reader: small italic serif was hard to read.
  verseText: { fontFamily: 'Newsreader_400Regular', fontSize: 17, lineHeight: 26 },
  verseLabel: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2, marginTop: 6 },
  verseToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 14 },
  verseToggleText: { marginTop: 0 },

  twist: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  twistPrompt: { fontFamily: 'Newsreader_400Regular', fontSize: 26, lineHeight: 35, textAlign: 'center', marginTop: 16, alignSelf: 'stretch' },
  twistBoxes: { marginTop: 24 },
  twistReveal: { marginTop: 22, alignItems: 'center' },
  twistRevealText: { fontFamily: 'Newsreader_400Regular', fontSize: 19, lineHeight: 28, textAlign: 'center', alignSelf: 'stretch' },
  twistVerse: { alignSelf: 'stretch', alignItems: 'center' },
  route: { marginTop: 22, alignSelf: 'center' },
  routeStop: { alignItems: 'flex-start' },
  routeDots: { marginLeft: 4, paddingVertical: 3, gap: 4 },
  routeDot: { width: 3, height: 3, borderRadius: 1.5 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  routePin: { width: 11, height: 11, borderRadius: 3, transform: [{ rotate: '45deg' }] },
  routeCity: { fontFamily: 'Newsreader_400Regular', fontSize: 19 },

  done: { flex: 1, paddingHorizontal: 24 },
  doneCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  doneMedalWrap: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  doneRing: { position: 'absolute', width: 132, height: 132, borderRadius: 66, borderWidth: 1.5 },
  doneSeal: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  doneSealClip: { ...StyleSheet.absoluteFillObject, borderRadius: 54, overflow: 'hidden' },
  spark: { position: 'absolute', width: 9, height: 9, borderRadius: 1.5 },
  doneText: { alignItems: 'center', marginTop: 18 },
  doneTitle: { fontFamily: 'Newsreader_400Regular', fontSize: 34, marginTop: 10 },
});
