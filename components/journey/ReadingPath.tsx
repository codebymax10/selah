import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Defs, G, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  FadeIn,
  FadeOut,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollOffset,
  useSharedValue,
  withRepeat,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useCurrentDayKey } from '@/lib/useStreak';
import { useJourney } from '@/lib/useJourney';
import { useRoadStops } from '@/lib/journey/roadStops';
import { NativeTabBar } from '@/modules/liquid-glass';
import WrapText from '@/components/WrapText';
import { Colors } from '@/constants/Colors';
import { READING_PATH } from '@/constants/bookJourneys/path';
import { isBookJourney } from '@/constants/StarterJourneys';
import { setPersonProperties, track } from '@/lib/analytics';
import { noteDayOpenSource } from '@/lib/journey/dayOpenSource';
import { claimNavigation } from '@/lib/navigationGuard';
import {
  buildReadingPath,
  type PathNode,
  type PathSectionView,
  type ReadingPathView,
} from '@/lib/journey/readingPath';
import { currentDayIndex, editionProp } from '@/lib/journey/types';
import { readingMinutes } from '@/lib/journey/readingTime';
import { useReadLaterOffer, type ReadLaterOffer } from '@/lib/notifications/readLater';

/** What today's card adds beyond the road: how long today takes, and on Day 1
 *  the "No time now? Remind me tonight" offer. */
type TodayExtras = { minutes: number | null; readLater: ReadLaterOffer | null };

// ─────────────────────────────────────────────────────────────────────────────
// The reading path: one road through whole books, a stop for every chapter.
// Three materials for three states, all tokens with a little thickness (a
// face on a darker edge, sinking onto it when pressed): the road ahead is
// ivory paper with a gilt rim on a dotted trail, each chapter read is struck
// in bronze, and today's stop is the lamp, a lit terracotta seal in a pool of
// light (Psalm 119:105) on the centre axis, under the one high surface on the
// screen, today's card. Once today's chapter is read the lamp goes out: that
// chapter carries a small check, and tomorrow's stop waits unlit, ringed in
// terracotta with a small moon, under a card that says so. No text sits on the road:
// day numbers live in the seals ("DAY 3"), quiz and detour stops (lozenges) carry
// a small two-line label beside them, and the road runs on unbroken through
// every stop. Books open with a title page printed on the paper and end in a
// medallion. Only the stops and the road carry state.
// ─────────────────────────────────────────────────────────────────────────────

type GlowStop = { color: string; opacity: number };

type Pal = {
  bg: readonly [string, string, string];
  bgFlat: string;
  bgFlatClear: string;
  /** The background's last stop, for the scrim under the Today pill. */
  bgEnd: string;
  bgEndClear: string;
  /** The top bar's colour where it fades into the page. */
  barFade: string;
  barFadeClear: string;
  cardEdge: string;
  cardHighlight: string;
  /** The journey overview card's paper. */
  cardBase: string;
  plate: readonly [string, string, string];
  ink: string;
  ink2: string;
  ink3: string;
  gilt: string;
  giltSoft: string;
  /** The top bar's "Your journey" pill fill. */
  pill: string;
  /** Hairline rules inside the overview card. */
  giltLineFaint: string;
  doneGrad: readonly [string, string, string];
  doneInk: string;
  doneRing: string;
  /** Every stop is a token with a little thickness: the darker edge its face
   *  sits on. One per material: bronze (read), ivory (ahead). */
  doneEdge: string;
  aheadEdge: string;
  /** A domed light across each struck seal, from the upper left. */
  sealSheen: string;
  sealSheenClear: string;
  lockEdge: string;
  lockedInk: string;
  /** The road ahead's stops are raised ivory paper, lit from the top. */
  openFill: readonly [string, string];
  openShadowOpacity: number;
  roadAhead: string;
  lampShadow: string;
  glow: readonly [GlowStop, GlowStop, GlowStop, GlowStop];
  /** The lamp's pool never breathes below this opacity. */
  glowMin: number;
  /** Today's Continue button, its darker edge (like the quiz's buttons), and its type. */
  cta: string;
  ctaEdge: string;
  onCta: string;
  accent: string;
  shadow: string;
  glassTint: 'light' | 'dark';
  glassWash: string;
  glassEdge: string;
  statusBar: 'light' | 'dark';
  /** A warm paper wash laid over the road while a stop's small card is open. */
  veil: string;
};

const palette: Record<'light' | 'dark', Pal> = {
  light: {
    bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'],
    bgFlat: '#FBF5EC',
    bgFlatClear: 'rgba(251, 245, 236, 0)',
    bgEnd: '#FAE1C6',
    bgEndClear: 'rgba(250, 225, 198, 0)',
    barFade: 'rgba(251, 237, 214, 0.94)',
    barFadeClear: 'rgba(251, 237, 214, 0)',
    cardEdge: 'rgba(120, 80, 40, 0.17)',
    cardHighlight: 'rgba(255, 255, 255, 0.9)',
    cardBase: '#FBEDD9',
    plate: ['#FFFDF8', '#FCF6EC', '#FAF3E5'],
    ink: '#2A1B10',
    ink2: '#5A4632',
    ink3: '#8A7156',
    gilt: Colors.light.journeyGilt,
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    pill: 'rgba(168, 102, 42, 0.07)',
    giltLineFaint: 'rgba(168, 102, 42, 0.16)',
    // A read day is today's terracotta, quieter: paler and softer, so the
    // one key still to press is the only full-strength one on the road.
    doneGrad: ['#E9C3A6', '#DDA987', '#CD936E'],
    doneInk: '#FFF9F2',
    doneRing: 'rgba(255, 249, 242, 0.45)',
    doneEdge: '#B57B58',
    // A warm tan, a step darker than the parchment, so an ivory token reads
    // as an object on cream instead of a faint outline.
    aheadEdge: '#DCC5A1',
    sealSheen: 'rgba(255, 246, 232, 0.34)',
    sealSheenClear: 'rgba(255, 246, 232, 0)',
    lockEdge: 'rgba(150, 92, 38, 0.58)',
    lockedInk: '#664629',
    openFill: ['#FFFEFA', '#F6EBD8'],
    openShadowOpacity: 0.13,
    roadAhead: 'rgba(158, 98, 42, 0.5)',
    lampShadow: '#C8662F',
    glow: [
      { color: '#FFFCF5', opacity: 1 },
      { color: '#FFF4E0', opacity: 1 },
      { color: '#FDE8C8', opacity: 0.6 },
      { color: '#FDE8C8', opacity: 0 },
    ],
    glowMin: 0.85,
    cta: '#BC7148',
    ctaEdge: '#94532E',
    onCta: '#FCF6EC',
    accent: '#B5622E',
    shadow: '#7A4E22',
    glassTint: 'light',
    glassWash: 'rgba(255, 252, 246, 0.72)',
    glassEdge: 'rgba(122, 78, 34, 0.16)',
    statusBar: 'dark',
    veil: 'rgba(250, 241, 226, 0.5)',
  },
  dark: {
    bg: ['#171513', '#141210', '#111010'],
    bgFlat: '#151312',
    bgFlatClear: 'rgba(21, 19, 18, 0)',
    bgEnd: '#111010',
    bgEndClear: 'rgba(17, 16, 16, 0)',
    barFade: '#151312',
    barFadeClear: 'rgba(21, 19, 18, 0)',
    cardEdge: 'rgba(0, 0, 0, 0.55)',
    cardHighlight: 'rgba(255, 255, 255, 0.07)',
    cardBase: '#2E2720',
    plate: ['#2A2825', '#242220', '#1F1D1B'],
    ink: '#F7F2E8',
    ink2: '#E4DDD0',
    ink3: '#C2BAAA',
    gilt: Colors.dark.journeyGilt,
    giltSoft: 'rgba(224, 178, 110, 0.42)',
    pill: 'rgba(242, 235, 221, 0.06)',
    giltLineFaint: 'rgba(224, 178, 110, 0.14)',
    // Today's bone, quieter (see light).
    doneGrad: ['#A79D8D', '#958B7C', '#827869'],
    doneInk: '#1D1206',
    doneRing: 'rgba(255, 247, 238, 0.3)',
    doneEdge: '#4F483E',
    // Darker than the page: on near-black the edge reads as the token's
    // underside rather than a lighter rim.
    aheadEdge: '#0B0A09',
    sealSheen: 'rgba(255, 246, 232, 0.22)',
    sealSheenClear: 'rgba(255, 246, 232, 0)',
    lockEdge: 'rgba(232, 191, 130, 0.36)',
    lockedInk: '#B3A99A',
    openFill: ['#27241F', '#1C1A17'],
    openShadowOpacity: 0.40,
    roadAhead: 'rgba(232, 191, 130, 0.3)',
    lampShadow: '#E08A4A',
    glow: [
      { color: '#F2A65E', opacity: 0.16 },
      { color: '#F2A65E', opacity: 0.07 },
      { color: '#F2A65E', opacity: 0.02 },
      { color: '#F2A65E', opacity: 0 },
    ],
    glowMin: 0.75,
    cta: '#EFE4D2',
    ctaEdge: '#B8AA92',
    onCta: '#2A1B10',
    accent: '#E0A672',
    shadow: '#000000',
    glassTint: 'dark',
    glassWash: 'rgba(37, 35, 33, 0.72)',
    glassEdge: 'rgba(255, 236, 210, 0.16)',
    statusBar: 'light',
    veil: 'rgba(21, 19, 18, 0.45)',
  },
};

const GLOW_OFFSETS = [0, 0.3, 0.62, 1] as const;

// ── Road geometry ────────────────────────────────────────────────────────────
const DOT = 54;
// Today's stop is its card: the road comes down into the card's top edge and
// leaves from its foot. Its one button is Continue.
const CARD_AIR = 8; // extra air between today's card and the stops either side
// A token's edge: its face sits this far above a darker rim, a coin's edge
// rather than a key's, so the road stays calm (the chunky keys are the quiz's).
const LIP = 1.5;
// Today's round key in its card.
const DAY_KEY = 74;
const SPECIAL = 40; // the lozenge's side; it stands ~57 tall when turned
const SPECIAL_H = 57;
const SPECIAL_R = 5; // the lozenge's corner radius
const MILESTONE = 88;
const MILESTONE_INSET = 5;
const LABEL_H = 26; // room under a milestone for its one line
const SPECIAL_LABEL_GAP = 12; // between a diamond's tip and its label beside it
const GAP = 28; // clear space between neighbouring stops
// The road: solid gilt where it has been walked, a dotted trail ahead.
const ROAD_W = 3;
const TRAIL_W = 3.5;
const TRAIL_DASH = '0.01 9';
const LEGS_PER_BEND = 5; // how many legs of road one swing to the side spans
const SEGMENT_TOP = 40;
const SEGMENT_BOTTOM = 24;
const PLATE_TOP = 32; // air above each title page; the road runs through it
// Where the road's tail ends inside the next title page: on its ornament's
// lozenge, whose top tip sits at PLATE_TOP + 7 − 4√2 ≈ PLATE_TOP + 1.3. The
// road runs ~1pt on into the tip's 1pt border (never through to the hollow
// inside), because the road and the lozenge land on the pixel grid
// differently as the page scrolls; ending on the exact tip left a sliver of
// paper between them.
const PLATE_ROAD_END = PLATE_TOP + 2.5;
// A stop's card speaks from it like a bubble: a turned-square pointer whose
// tip lands just short of the stop, so it reads as the stop's own label.
const POINTER = 22; // the cards' pointer, a turned square centred on an edge
const POINTER_BOX = 34; // the clip it hangs in (its turned width is ~31.1)
const POINTER_HANG = POINTER / Math.SQRT2; // how far its tip hangs past the edge
const CALLOUT_GUESS = 150; // today's card height until it is measured
// Today's card is a stop, not a poster: narrower than the screen's measure so
// the road around it stays the hero.
function todayCardWidth(width: number): number {
  return Math.min(300, width - 56);
}
const GLOW_R = 200;
const MILESTONE_GLOW_R = 120;

type Placed = {
  node: PathNode;
  x: number;
  y: number;
  h: number;
  /** A diamond's label sits beside it, on the roomier side. */
  side?: 'left' | 'right';
};
type SegmentLayout = {
  placed: Placed[];
  height: number;
  /** How many bends this book's road made (to alternate the next book's). */
  bends: number;
  /** The foot of today's card, when today is in this book: the road leaves from it. */
  lampFoot: number | null;
};

function nodeHeight(node: PathNode, lampKey: string | null): number {
  switch (node.kind) {
    // Today's stop is placed at its card's top edge; the card hangs below.
    case 'chapter': return node.key === lampKey ? 0 : DOT;
    case 'quiz':
    case 'detour': return SPECIAL_H;
    case 'milestone': return MILESTONE;
  }
}

// A milestone carries a line of text under it (a diamond's sits beside it).
function hasLabel(node: PathNode): boolean {
  return node.kind === 'milestone';
}

// Where a diamond's label goes: toward the middle of the page, away from the
// edge it swings out to. On the centre line it goes opposite the stop the road
// is heading to, so the road never runs under the type.
function labelSide(xs: number[], i: number, center: number): 'left' | 'right' {
  const x = xs[i];
  if (x < center - 0.5) return 'right';
  if (x > center + 0.5) return 'left';
  const near = [xs[i + 1], xs[i - 1]].find(v => v != null && Math.abs(v - center) > 0.5);
  return near != null && near > center ? 'left' : 'right';
}

function layoutSection(
  view: PathSectionView,
  width: number,
  calloutH: number,
  startDir: 1 | -1,
  lampKey: string | null,
): SegmentLayout {
  const center = width / 2;
  const amp = Math.min(80, width * 0.2);

  // The road between two fixed points — a book's title page, today's lamp,
  // the milestone — swings side to side in bends of about LEGS_PER_BEND legs
  // that share their end stops. In each bend the first and last stops sit on
  // the centre line and the stops between swing out along half a sine. Short
  // bends swing less, so no leg is ever steep. Bends alternate sides down the
  // whole road (startDir carries across books). The stop before today closes
  // its stretch on the centre line, so that stop, today's card and the lamp
  // stand on one vertical line. A stop's x depends only on its stretch, so it
  // is settled before the stops are spaced down the page.
  const isStop = (n: PathNode) => n.kind === 'chapter' || n.kind === 'quiz' || n.kind === 'detour';
  const xs = view.nodes.map(() => center);
  const stretches: number[][] = [];
  let run: number[] = [];
  view.nodes.forEach((node, i) => {
    if (!isStop(node)) {
      if (run.length) stretches.push(run);
      run = [];
      return;
    }
    if (node.key === lampKey) {
      if (run.length) stretches.push(run);
      run = [i];
      return;
    }
    run.push(i);
  });
  if (run.length) stretches.push(run);
  let dir: number = startDir;
  let bends = 0;
  for (const stretch of stretches) {
    const legs = stretch.length - 1;
    if (legs <= 0) continue;
    const count = Math.max(1, Math.round(legs / LEGS_PER_BEND));
    let start = 0;
    for (let b = 0; b < count; b++) {
      const end = Math.round(((b + 1) * legs) / count);
      const n = end - start;
      const bend = amp * Math.min(1, n / 4);
      for (let k = 0; k <= n; k++) {
        xs[stretch[start + k]] = center + dir * bend * Math.sin((Math.PI * k) / n);
      }
      dir = -dir;
      bends++;
      start = end;
    }
  }

  // Today's stop is placed at its card's top edge; the card hangs calloutH below.
  const below = (pl: Placed) => (pl.node.key === lampKey ? calloutH : pl.h / 2);
  const placed: Placed[] = [];
  let y = 0;
  view.nodes.forEach((node, i) => {
    const h = nodeHeight(node, lampKey);
    if (i === 0) {
      y = SEGMENT_TOP + h / 2;
    } else {
      const prev = placed[i - 1];
      const air = node.key === lampKey || prev.node.key === lampKey ? GAP + CARD_AIR : GAP;
      y += below(prev) + (hasLabel(prev.node) ? LABEL_H : 0) + air + h / 2;
    }
    const side = node.kind === 'quiz' || node.kind === 'detour' ? labelSide(xs, i, center) : undefined;
    placed.push({ node, x: xs[i], y, h, side });
  });
  const last = placed[placed.length - 1];
  const lamp = placed.find(pl => pl.node.key === lampKey);
  return { placed, height: last.y + last.h / 2 + LABEL_H + SEGMENT_BOTTOM, bends, lampFoot: lamp ? lamp.y + calloutH : null };
}

function isReached(node: PathNode): boolean {
  switch (node.kind) {
    case 'chapter': return node.state !== 'locked';
    case 'quiz':
    case 'detour': return node.state !== 'locked';
    default: return node.state === 'done';
  }
}

// The road is one smooth curve through every stop's centre: x as a smooth
// function of y (a cubic Hermite spline), so it flows from stop to stop with
// no kinks or wiggles where the legs meet. Each stop's slope follows its
// neighbours; a `vertical` point (the ends, the lamp and the stop above it,
// which stand on one line with today's card) is passed straight down.
// Returns one Bézier leg per pair of points, so the gilt and the dotted trail can
// split the same curve at any stop.
type RoadPoint = { x: number; y: number; vertical?: boolean };
function roadLegs(points: RoadPoint[]): string[] {
  const slopes = points.map((pt, i) => {
    const a = points[i - 1];
    const b = points[i + 1];
    if (pt.vertical || !a || !b || b.y - a.y < 1) return 0;
    return (b.x - a.x) / (b.y - a.y);
  });
  const legs: string[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const third = (b.y - a.y) / 3;
    legs.push(` C ${a.x + slopes[i - 1] * third} ${a.y + third}, ${b.x - slopes[i] * third} ${b.y - third}, ${b.x} ${b.y}`);
  }
  return legs;
}

function roadPath(points: RoadPoint[], legs: string[], from: number, to: number): string {
  if (to <= from) return '';
  return `M ${points[from].x} ${points[from].y}` + legs.slice(from, to).join('');
}

// When the path is the Home tab it has no back button: the top bar carries
// the streak and the account, the tab bar stays up, and Home's jobs (the
// sign-in hand-off, a card for a plan that isn't on the road) come in here.
export type ReadingPathHome = {
  streak: number;
  /** The reader's initial, for the account button. */
  initial: string;
  onStreak: () => void;
  onAccount: () => void;
  /** Called once the road has laid out and settled on today. */
  onReady: () => void;
  /** Shown above the road when the active plan is not on it. */
  header?: React.ReactNode;
};

// Home's watercolour parchment (light mode), the page the road is drawn on.
const PARCHMENT = require('../../assets/images/home-parchment-bg.png');
const PARCHMENT_WASH = 'rgba(252, 247, 240, 0.22)';

// How much taller than the screen the drifting page is (see the parallax).
const PARALLAX_EXTRA = 0.5;

// Room for the floating tab bar when the path is a tab.
const TAB_CLEAR = 74;

export default function ReadingPath({ home }: { home?: ReadingPathHome } = {}) {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const { width, height: viewportH } = useWindowDimensions();
  const { active, history, paused, startStarter, loading } = useJourney();
  const { stops } = useRoadStops();

  const asHome = home != null;
  const readLater = useReadLaterOffer(asHome ? active : null);
  const todayMinutes = useMemo(() => {
    const day = active ? active.days[currentDayIndex(active)] : null;
    return day ? readingMinutes(day) : null;
  }, [active]);
  const todayExtras = useMemo<TodayExtras>(() => ({ minutes: todayMinutes, readLater }), [todayMinutes, readLater]);
  const tabClear = asHome ? TAB_CLEAR : 0;


  // Today's card is measured, not guessed: the road leaves exactly its height
  // (plus air) above the lamp. Null until the card has laid out once.
  const [calloutH, setCalloutH] = useState<number | null>(null);
  const onCalloutHeight = useCallback((h: number) => {
    setCalloutH(prev => (prev == null || Math.abs(prev - h) > 1 ? h : prev));
  }, []);
  const calloutRoom = calloutH ?? CALLOUT_GUESS;
  // Today's card's top and foot (the stop is placed at its top edge).
  const todayTop = (absY: number) => absY;
  const todayBottom = (absY: number) => absY + calloutRoom;

  const quiet = asHome && home?.header != null;
  // Rebuilt when the date changes too, so a day sealed last night stops
  // showing "Until tomorrow" the next morning (app left alive overnight).
  const today = useCurrentDayKey();
  const road: ReadingPathView = useMemo(
    () => buildReadingPath(active, history, undefined, { quiet, stopsDone: stops.done, paused }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, history, quiet, stops.done, paused, today],
  );
  // Each run of road bulges the other way from the run before it, across
  // book boundaries too.
  const layouts = useMemo(() => {
    let bends = 0;
    return road.sections.map(s => {
      const layout = layoutSection(s, width, calloutRoom, bends % 2 === 0 ? 1 : -1, road.lampKey);
      bends += layout.bends;
      return layout;
    });
  }, [road, width, calloutRoom]);

  // ── Scroll tracking: which book is under the top bar, whether today's
  // stop is on screen, and the one-time jump to today on open.
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollOffset = useScrollOffset(scrollRef);
  const [contentH, setContentH] = useState(0);
  const segmentTops = useRef<Record<string, number>>({});
  const plateTops = useRef<Record<string, number>>({});
  const [measured, setMeasured] = useState(0);
  const didInitialScroll = useRef(false);
  const lastCentredKey = useRef<string | null>(null);
  const [scrollY, setScrollY] = useState(0);
  // The exact offset, for placing a stop's small card when it opens.
  const scrollYRef = useRef(0);
  const topBarH = insets.top + 58;

  // ── A stop's small card: every stop but today's lamp grows one when tapped.
  // One at a time. It is measured hidden, placed (the road scrolls first when
  // it needs room), then grows; it closes in reverse before it unmounts.
  const [pop, setPop] = useState<PopState | null>(null);
  // The focus: 0 → 1 as a card opens (the veil comes up, the road around the
  // card clears), back to 0 as it closes.
  const focus = useSharedValue(0);
  const closePop = useCallback(() => {
    focus.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.quad) });
    setPop(prev => (prev && !prev.closing ? { ...prev, closing: true } : prev));
  }, [focus]);
  // Each opening has its own id, so a stop tapped again while its card is
  // still closing opens a fresh card instead of reviving the closing one.
  const popSeq = useRef(0);
  const beginning = useRef(false);
  const onPopClosed = useCallback((id: number) => {
    setPop(prev => (prev?.id === id ? null : prev));
  }, []);
  // The road's own smooth scroll, driven on the UI thread so the card can
  // wait for it to land.
  const autoScrollY = useSharedValue(0);
  const autoScrolling = useSharedValue(false);
  useAnimatedReaction(
    () => autoScrollY.value,
    y => {
      if (autoScrolling.value) scrollTo(scrollRef, 0, y, false);
    },
  );
  const stopAutoScroll = () => {
    cancelAnimation(autoScrollY);
    autoScrolling.value = false;
  };

  const currentSectionIndex = road.sections.findIndex(s => s.nodes.some(n => n.key === road.lampKey));
  const currentPlaced = currentSectionIndex >= 0
    ? layouts[currentSectionIndex].placed.find(pl => pl.node.key === road.lampKey) ?? null
    : null;
  const currentSectionKey = currentSectionIndex >= 0 ? road.sections[currentSectionIndex].section.key : null;
  const currentAbsY = currentPlaced && currentSectionKey != null && segmentTops.current[currentSectionKey] != null
    ? segmentTops.current[currentSectionKey] + currentPlaced.y
    : null;

  // Positions are kept in scroll-content coordinates: the road starts below
  // the content's top padding.
  const roadTop = topBarH + 4;
  const onSegmentLayout = (key: string) => (e: LayoutChangeEvent) => {
    const first = segmentTops.current[key] == null;
    segmentTops.current[key] = roadTop + e.nativeEvent.layout.y;
    if (first) setMeasured(m => m + 1);
  };
  const onHeaderLayout = (key: string) => (e: LayoutChangeEvent) => {
    plateTops.current[key] = roadTop + e.nativeEvent.layout.y;
  };

  // Jump to today's stop once everything above it has a position and today's
  // card has its real height (it sets how far down the lamp sits).
  // Wait for the saved journey too: on a cold start the road first renders with
  // no plan loaded (today = Mark 1), and jumping then would strand the reader
  // at the top once the real plan arrives.
  // When today's card already fits on the opening screen (the first days),
  // stay at the top: the reader sees the book's title page and today
  // together. Later days open with today's card in the middle of the page
  // between the bars: the road walked above it, the way ahead below.
  const todayOffset = (absY: number) =>
    todayBottom(absY) <= viewportH - insets.bottom - tabClear - 16
      ? 0
      : Math.max(0, (todayTop(absY) + todayBottom(absY)) / 2 - (topBarH + viewportH - insets.bottom - tabClear) / 2);
  if (
    !didInitialScroll.current &&
    !loading &&
    currentAbsY != null &&
    calloutH != null &&
    measured >= road.sections.length
  ) {
    didInitialScroll.current = true;
    lastCentredKey.current = road.lampKey;
    const target = todayOffset(currentAbsY);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: target, animated: false }));
  }

  // As a tab the screen stays mounted: coming back from a sealed day, move to
  // the new today. Refs keep the focus callback reading current values.
  const centreRef = useRef<() => void>(() => {});
  centreRef.current = () => {
    if (!didInitialScroll.current || currentAbsY == null || road.lampKey === lastCentredKey.current) return;
    lastCentredKey.current = road.lampKey;
    scrollRef.current?.scrollTo({ y: todayOffset(currentAbsY), animated: true });
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(asHome, true);
      const t = setTimeout(() => centreRef.current(), 250);
      return () => {
        clearTimeout(t);
        setPop(null);
        focus.value = 0;
      };
    }, [asHome, focus]),
  );

  // Tell Home (the sign-in hand-off veil) once the road is laid out and, when
  // there is a today, settled on it — two painted frames later.
  const readySent = useRef(false);
  const onReady = home?.onReady;
  const settled = !loading && measured >= road.sections.length && (road.lampKey == null || didInitialScroll.current);
  useEffect(() => {
    if (!settled || readySent.current || !onReady) return;
    readySent.current = true;
    let second: number | undefined;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => onReady()); });
    return () => {
      cancelAnimationFrame(first);
      if (second !== undefined) cancelAnimationFrame(second);
    };
  }, [settled, onReady]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    scrollYRef.current = y;
    // While the road scrolls itself under an opening card, nothing re-renders
    // (the top bar catches up when it lands, see settleScrollY).
    if (autoScrolling.value) return;
    // Only re-render when the top bar's label or the jump button would change.
    setScrollY(prev => (Math.abs(prev - y) > 24 ? y : prev));
  };
  const settleScrollY = (y: number) => {
    scrollYRef.current = y;
    setScrollY(y);
  };
  // At rest, take the exact offset so the top bar's label isn't left up to
  // 24pt stale (it would name a book that's still on screen).
  const onScrollRest = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = e.nativeEvent.contentOffset.y;
    setScrollY(e.nativeEvent.contentOffset.y);
  };

  // The pill (and its tall scrim) only shows once today is wholly out of
  // view, so it never sits over the card: down once the card's top has gone
  // below the visible page, up once the lamp's halo has gone under the top bar.
  const jumpDir: 'up' | 'down' | null = currentAbsY == null
    ? null
    : todayBottom(currentAbsY) < scrollY + topBarH
      ? 'up'
      : todayTop(currentAbsY) > scrollY + viewportH - tabClear - insets.bottom
        ? 'down'
        : null;

  // Today's card with its lamp and halo, and each book's title page (its type),
  // in scroll-content coordinates: a stop's card never covers them.
  function popBlocks() {
    const blocks: { left: number; right: number; top: number; bottom: number; today: boolean }[] = [];
    if (currentAbsY != null) {
      const todayW = todayCardWidth(width);
      blocks.push({
        left: (width - todayW) / 2,
        right: (width + todayW) / 2,
        top: todayTop(currentAbsY),
        bottom: todayBottom(currentAbsY),
        today: true,
      });
    }
    road.sections.forEach((_, i) => {
      const lines = plateLines(i);
      if (lines) blocks.push({ left: 32, right: width - 32, top: lines.title.top, bottom: lines.subtitle.bottom, today: false });
    });
    return blocks;
  }

  // A title page's two lines, in scroll-content coordinates. Title lines are
  // 40pt and subtitle lines 23 (6 apart); how many of each is read off the
  // page's measured height.
  function plateLines(i: number) {
    const key = road.sections[i].section.key;
    const plateTop = plateTops.current[key];
    const roadStart = segmentTops.current[key];
    if (plateTop == null || roadStart == null) return null;
    const top = plateTop + PLATE_TOP;
    const textTop = top + (i > 0 ? 28 : 0); // the ornament, and the title's 14 under it
    const bottom = roadStart - 18;
    let titleLines = 1;
    let err = Infinity;
    for (const t of [1, 2]) {
      for (const sub of [1, 2]) {
        const d = Math.abs(40 * t + 6 + 23 * sub - (bottom - textTop));
        if (d < err) {
          err = d;
          titleLines = t;
        }
      }
    }
    const titleBottom = textTop + 40 * titleLines;
    return { title: { top, bottom: titleBottom }, subtitle: { top: titleBottom + 6, bottom } };
  }

  // Where a stop's small card opens. The stop is scrolled to the middle of the
  // page between the top bar and the tab bar. The card never
  // covers today's card (with its lamp and halo) or a title page, and keeps
  // 24pt clear of today's card: above the stop by preference, then below,
  // else whichever side leaves more room. (Anything else within 24pt of the
  // card stays under the veil; only what it covers clears away.) Rects come in segment
  // coordinates.
  function placeStopCard(sectionKey: string, r: StopCardRects): { below: boolean; target: number } {
    const segTop = segmentTops.current[sectionKey] ?? 0;
    const maxScroll = Math.max(0, contentH - viewportH);
    const blocks = popBlocks();
    // The card's clearance from today's card, or -1 when it would cover a block.
    const clearance = (top: number, bottom: number) => {
      let gap = Infinity;
      for (const b of blocks) {
        if (r.right <= b.left || r.left >= b.right) continue;
        if (top < b.bottom && bottom > b.top) return -1;
        if (!b.today) continue;
        gap = Math.min(gap, b.bottom <= top ? top - b.bottom : b.top - bottom);
      }
      return gap;
    };
    const pillAt = (sc: number) =>
      currentAbsY != null &&
      (todayBottom(currentAbsY) < sc + topBarH ||
        todayTop(currentAbsY) > sc + viewportH - tabClear - insets.bottom);
    const visTop = topBarH + 8;
    const visBottom = (sc: number) => viewportH - insets.bottom - tabClear - (pillAt(sc) ? 132 : 8);
    // The tapped stop always lands at the same height: the middle of the page
    // between the top bar and the tab bar, room for a card either way. Only
    // the road's ends can stop it short.
    const anchor = (topBarH + viewportH - insets.bottom - tabClear) / 2;
    const sc = Math.min(maxScroll, Math.max(0, segTop + r.nodeY - anchor));
    const sides = [
      { below: false, top: r.aboveTop, bottom: r.aboveBottom, spanTop: r.aboveTop, spanBottom: r.nodeBottom },
      { below: true, top: r.belowTop, bottom: r.belowBottom, spanTop: r.nodeTop, spanBottom: r.belowBottom },
    ].map(side => {
      const spanTop = segTop + side.spanTop;
      const spanBottom = segTop + side.spanBottom;
      return {
        below: side.below,
        sc,
        gap: clearance(segTop + side.top, segTop + side.bottom),
        fits: spanTop - sc >= visTop && spanBottom - sc <= visBottom(sc),
      };
    });
    const roomiest = (list: typeof sides) => list.reduce<(typeof sides)[number] | null>((a, b) => (!a || b.gap > a.gap ? b : a), null);
    const pick =
      sides.find(sd => sd.gap >= 24 && sd.fits) ??
      roomiest(sides.filter(sd => sd.gap >= 0 && sd.fits)) ??
      roomiest(sides.filter(sd => sd.gap >= 0)) ??
      sides[0];
    return { below: pick.below, target: pick.sc };
  }

  // What clears away while a card is open: only stops, labels and title-page
  // lines the card itself (with its pointer) would cover. Everything else
  // stays under the veil.
  function coveredStops(key: string, cover: { top: number; bottom: number; left: number; right: number }[]): string[] {
    const out: string[] = [];
    road.sections.forEach((sec, i) => {
      const segTop = segmentTops.current[sec.section.key];
      if (segTop == null) return;
      for (const pl of layouts[i].placed) {
        if (pl.node.key === key || pl.node.key === road.lampKey) continue;
        const e = stopExtent(pl, width);
        const top = segTop + e.top;
        const bottom = segTop + e.bottom;
        if (cover.some(c => top < c.bottom && bottom > c.top && e.left < c.right && e.right > c.left)) out.push(pl.node.key);
      }
      const lines = plateLines(i);
      if (lines) {
        // Title-page type also clears when the card comes within 24pt of it.
        const covers = (l: { top: number; bottom: number }) =>
          cover.some(c => l.top < c.bottom + 24 && l.bottom > c.top - 24 && 32 < c.right + 24 && width - 32 > c.left - 24);
        if (covers(lines.title)) out.push(`${sec.section.key}:title`);
        if (covers(lines.subtitle)) out.push(`${sec.section.key}:subtitle`);
      }
    });
    return out;
  }

  // The card has measured itself: place it and settle what it covers, all in
  // one render. That render is the heavy frame (the road's mask is redrawn and
  // the covered stops are rewrapped), so the motion starts two frames after it
  // and no frame of the motion is lost to it. The card grows, the focus comes
  // up and, when the road needs room, it scrolls, all together, carrying the
  // growing card with it.
  const popRef = useRef<PopState | null>(null);
  popRef.current = pop;
  function onPopMeasured(sectionKey: string, id: number, key: string, r: StopCardRects) {
    const { below, target } = placeStopCard(sectionKey, r);
    const segTop = segmentTops.current[sectionKey] ?? 0;
    // The card's body, and its pointer between the body and the tip.
    const edge = segTop + (below ? r.belowTop + POP_HANG : r.aboveBottom - POP_HANG);
    const tip = segTop + (below ? r.belowTop : r.aboveBottom);
    const hidden = coveredStops(key, [
      below
        ? { top: edge, bottom: segTop + r.belowBottom, left: r.left, right: r.right }
        : { top: segTop + r.aboveTop, bottom: edge, left: r.left, right: r.right },
      { top: Math.min(edge, tip), bottom: Math.max(edge, tip), left: r.tipX - POINTER_BOX / 2, right: r.tipX + POINTER_BOX / 2 },
    ]);
    const cur = popRef.current;
    const opening = cur?.id === id && !cur.closing;
    setPop(prev => (prev?.id === id ? { ...prev, below, hidden, ready: !prev.closing } : prev));
    if (!opening) return;
    focus.value = withDelay(POP_START_DELAY, withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }));
    if (Math.abs(target - scrollYRef.current) <= 0.5) return;
    autoScrolling.value = true;
    autoScrollY.value = scrollYRef.current;
    autoScrollY.value = withDelay(
      POP_START_DELAY,
      withTiming(target, { duration: 380, easing: Easing.out(Easing.cubic) }, () => {
        autoScrolling.value = false;
        runOnJS(settleScrollY)(target);
      }),
    );
  }

  // The segments are memoized, so a tap or a scroll re-renders only the book
  // whose card is open, not the whole road. Their handlers must be stable:
  // each one reads the latest closure through a ref.
  const live = useRef({ road, pressStop, begin, openDay, openSpecial, onPopMeasured });
  live.current = { road, pressStop, begin, openDay, openSpecial, onPopMeasured };
  const segmentHandlers = useMemo(() => {
    const out: Record<string, {
      onPressStop: (node: PathNode) => void;
      onBegin: () => void;
      onPopMeasured: (id: number, key: string, r: StopCardRects) => void;
    }> = {};
    for (const sec of road.sections) {
      const k = sec.section.key;
      const latest = () => live.current.road.sections.find(v => v.section.key === k) ?? sec;
      out[k] = {
        onPressStop: node => live.current.pressStop(latest(), node),
        onBegin: () => live.current.begin(latest()),
        onPopMeasured: (id, key, r) => live.current.onPopMeasured(k, id, key, r),
      };
    }
    return out;
  }, [road]);
  const stableOpenDay = useCallback((dayIndex: number) => live.current.openDay(dayIndex), []);
  const stableOpenSpecial = useCallback((node: PathNode) => live.current.openSpecial(node), []);

  function jumpToToday() {
    if (currentAbsY == null) return;
    Haptics.selectionAsync();
    scrollRef.current?.scrollTo({ y: todayOffset(currentAbsY), animated: true });
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  // ── "Your journey": a card that drops from the top bar with every book on
  // the road and how far along each one is; a book jumps the road to it.
  const [overviewOpen, setOverviewOpen] = useState(false);
  const menu = useSharedValue(0);
  const overviewCardStyle = useAnimatedStyle(() => ({
    opacity: menu.value,
    transform: [{ translateY: (1 - menu.value) * -10 }],
  }));
  const overviewBackdropStyle = useAnimatedStyle(() => ({ opacity: menu.value }));
  const pillChevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${menu.value * 180}deg` }] }));
  function setOverview(open: boolean) {
    setOverviewOpen(open);
    menu.value = withTiming(open ? 1 : 0, { duration: open ? 220 : 160, easing: Easing.out(Easing.quad) });
  }
  // Android Back closes the overview or a stop's card first (overlays, not Modals).
  useFocusEffect(
    useCallback(() => {
      const popOpen = pop != null && !pop.closing;
      if (!overviewOpen && !popOpen) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (overviewOpen) setOverview(false);
        else closePop();
        return true;
      });
      return () => sub.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [overviewOpen, pop, closePop]),
  );
  function toggleOverview() {
    Haptics.selectionAsync();
    setOverview(!overviewOpen);
  }
  function jumpToBook(key: string) {
    setOverview(false);
    const top = plateTops.current[key];
    if (top == null) return;
    Haptics.selectionAsync();
    scrollRef.current?.scrollTo({ y: Math.max(0, top - topBarH + 8), animated: true });
  }
  const chaptersRead = road.sections.reduce((n, s) => n + s.chaptersDone, 0);
  const chaptersTotal = road.sections.reduce((n, s) => n + s.chapterCount, 0);

  // ── The ⋯ button: explore the other plans. There is no Leave: switching is
  // picking another plan there (the one set aside is paused, never lost), and
  // going back to the big road is the flagship card in that list.
  const planMode = road.mode === 'plan';
  // Where a plan hands back to when it's finished or left, by the same rule
  // useJourney uses: the book paused most recently, or else the first book not
  // yet finished.
  const pausedBookKey = paused.find(j => isBookJourney(j))?.starterKey;
  const backBook = planMode
    ? READING_PATH.find(sec => sec.starterKey === pausedBookKey)
      ?? READING_PATH.find(sec => !history.some(j => j.starterKey === sec.starterKey))
      ?? READING_PATH[0]
    : null;
  function openMore() {
    Haptics.selectionAsync();
    if (overviewOpen) setOverview(false);
    router.push('/journey/new');
  }

  // ── Stops
  // A quiz plays full screen; a detour opens in the day screen.
  function openSpecial(node: PathNode) {
    if ((node.kind !== 'quiz' && node.kind !== 'detour') || !claimNavigation()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    closePop();
    if (node.kind === 'quiz') router.push({ pathname: '/journey/quiz', params: { key: node.key } });
    else router.push({ pathname: '/journey/[day]', params: { day: 'detour', key: node.key } });
  }

  function openDay(dayIndex: number) {
    if (!claimNavigation()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    noteDayOpenSource('path');
    router.push(`/journey/${dayIndex}`);
  }

  function begin(section: PathSectionView) {
    const key = section.section.starterKey;
    if (!key || beginning.current) return;
    beginning.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Starting a book never costs progress: the journey it replaces is
    // paused, and a book paused earlier resumes where the reader left it.
    void (async () => {
      try {
        const { journey, resumed } = await startStarter(key);
        if (!resumed) {
          track('journey_started', { starter_key: key, day_count: journey.days.length, ...editionProp(journey) });
          setPersonProperties({ journey_key: key, journey_days_done: 0 });
        }
        const next = journey.days.find(d => !d.completed)?.index ?? 0;
        noteDayOpenSource('path');
        router.push(`/journey/${next}`);
      } catch {
        Alert.alert('Could not start that journey', 'Please try again.');
      } finally {
        // Held a moment past the push so a fast double tap can't start it twice.
        setTimeout(() => { beginning.current = false; }, 700);
      }
    })();
  }

  function pressStop(section: PathSectionView, node: PathNode) {
    // Every stop grows its small card (today's is its card, always open); a
    // second tap closes it.
    if (pop?.key === node.key && !pop.closing) {
      closePop();
      return;
    }
    stopAutoScroll();
    Haptics.selectionAsync();
    track('road_stop_tapped', { kind: node.kind, state: node.state });
    // Swapping from an open card keeps the veil up (focus stays at 1).
    popSeq.current += 1;
    setPop({ id: popSeq.current, key: node.key, closing: false, below: null, ready: false, hidden: [] });
  }

  // The page drifts behind the road: a slow parallax, so the road reads as
  // drawn on a sheet above it. The page is PARALLAX_EXTRA taller than the
  // screen and travels that extra over the whole road (pace clamped so it
  // never crawls or races), pinned at the top during overscroll. The bar
  // repaints the same element, so its strip of page always matches.
  const parallaxPx = viewportH * PARALLAX_EXTRA;
  const maxScroll = Math.max(1, contentH - viewportH);
  const parallaxPace = Math.min(0.16, Math.max(0.05, parallaxPx / maxScroll));
  const pageStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(parallaxPx, Math.max(0, scrollOffset.value * parallaxPace)) }],
  }));
  const backdrop = (
    <Animated.View style={[styles.page, { height: viewportH + parallaxPx }, pageStyle]} pointerEvents="none">
      {scheme === 'dark' ? (
        <LinearGradient colors={p.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      ) : (
        <>
          <Image source={PARCHMENT} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: PARCHMENT_WASH }]} />
        </>
      )}
    </Animated.View>
  );

  return (
    <View style={[styles.root, { backgroundColor: p.bgFlat }]}>
      <StatusBar style={p.statusBar} />
      {backdrop}

      <Animated.ScrollView
        ref={scrollRef}
        onContentSizeChange={(_, h) => setContentH(h)}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          stopAutoScroll();
          closePop();
        }}
        onScrollEndDrag={onScrollRest}
        onMomentumScrollEnd={onScrollRest}
        scrollEventThrottle={32}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: roadTop, paddingBottom: insets.bottom + 120 + tabClear }}
      >
        <Animated.View entering={FadeIn.duration(320)}>
          {/* While a stop's small card is open, a tap on the paper closes it.
              A tap on another stop swaps it: the stop takes the touch first. */}
          <Pressable onPress={closePop} disabled={pop == null} accessible={false}>
            {home?.header ? <View style={styles.homeHeader}>{home.header}</View> : null}
            {/* Plates and segments are direct children so every onLayout y is
                measured from the same origin (the top of the road). */}
            {road.sections.flatMap((s, i) => {
              const popHere = pop != null && s.nodes.some(n => n.key === pop.key);
              const before = i > 0 ? road.sections[i - 1].section : null;
              return [
                <View key={`${s.section.key}:plate`} onLayout={onHeaderLayout(s.section.key)}>
                  <BookPlate
                    view={s}
                    p={p}
                    first={i === 0}
                    focus={focus}
                    fadeTitle={!!pop?.ready && pop.hidden.includes(`${s.section.key}:title`)}
                    fadeSubtitle={!!pop?.ready && pop.hidden.includes(`${s.section.key}:subtitle`)}
                  />
                </View>,
                <View
                  key={`${s.section.key}:road`}
                  onLayout={onSegmentLayout(s.section.key)}
                  style={popHere ? styles.segmentRaised : undefined}
                >
                  <Segment
                    view={s}
                    layout={layouts[i]}
                    width={width}
                    p={p}
                    road={road}
                    tailExtra={i < road.sections.length - 1 ? PLATE_ROAD_END : 0}
                    first={i === 0}
                    onPressStop={segmentHandlers[s.section.key].onPressStop}
                    onBegin={segmentHandlers[s.section.key].onBegin}
                    onOpenDay={stableOpenDay}
                    onOpenSpecial={stableOpenSpecial}
                    onCalloutHeight={onCalloutHeight}
                    pop={popHere ? pop : null}
                    onPopClosed={onPopClosed}
                    prevBookEnd={before ? `${before.bookName} ${before.lastChapter}` : null}
                    onPopMeasured={segmentHandlers[s.section.key].onPopMeasured}
                    viewportH={viewportH}
                    focus={focus}
                    today={todayExtras}
                    scrollOffset={scrollOffset}
                    top={segmentTops.current[s.section.key] ?? null}
                  />
                </View>,
              ];
            })}
            <Text style={[styles.roadEnd, { color: p.ink3 }]}>
              {planMode && backBook ? `Then back to ${backBook.bookName}.` : 'More of the road is being written.'}
            </Text>
          </Pressable>
        </Animated.View>
      </Animated.ScrollView>

      {/* A short fade under the home indicator always; the tall one, so the
          Today pill sits on clean paper, only while the pill shows. */}
      <LinearGradient
        colors={[p.bgEndClear, p.bgEnd]}
        style={[styles.bottomScrim, { height: insets.bottom + 28 + tabClear }]}
        pointerEvents="none"
      />
      {jumpDir && (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(180)}
          pointerEvents="none"
          style={[styles.bottomScrim, { height: insets.bottom + 132 + tabClear }]}
        >
          <LinearGradient
            colors={[p.bgEndClear, p.bgEnd]}
            locations={[0, 1 - (insets.bottom + tabClear + 66) / (insets.bottom + tabClear + 132)]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}

      {/* The top bar: back, the "Your journey" pill (drops the overview), and
          the ⋯ menu. Solid through the bar, then a fade the road dissolves
          into. */}
      <View style={[styles.topBar, { height: topBarH + 32 }]} pointerEvents="box-none">
        {/* The page itself, repainted under the bar (full-screen size, clipped
            to the bar) so there's no flat band over the parchment… */}
        <View style={[styles.barPage, { height: topBarH }]} pointerEvents="none">
          <View style={{ height: viewportH }}>{backdrop}</View>
        </View>
        {/* …then a fade across the bar's edge, so the page copy blends into
            the road with no hard line. */}
        <LinearGradient
          colors={[p.barFadeClear, p.barFade, p.barFadeClear]}
          locations={[0, 0.33, 1]}
          style={[styles.barFade, { top: topBarH - 16 }]}
          pointerEvents="none"
        />
        <View style={[styles.topRow, { marginTop: insets.top }]} pointerEvents="box-none">
          {home ? (
            <View style={styles.chromeBtn}>
              <Pressable
                onPress={home.onStreak}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Streak, ${home.streak} days`}
                style={({ pressed }) => [styles.homeChip, { borderColor: p.giltSoft, backgroundColor: p.pill, opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="flame" size={13} color={p.accent} />
                <Text style={[styles.homeChipText, { color: p.ink2 }]}>{home.streak}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={leave} hitSlop={12} style={({ pressed }) => [styles.chromeBtn, { opacity: pressed ? 0.5 : 1 }]}>
              <Ionicons name="chevron-back" size={26} color={p.gilt} />
            </Pressable>
          )}
          <Pressable
            onPress={toggleOverview}
            hitSlop={10}
            style={({ pressed }) => [styles.journeyPill, { borderColor: p.giltSoft, backgroundColor: p.pill, opacity: pressed ? 0.62 : 1 }]}
          >
            <Text style={[styles.journeyPillText, { color: p.gilt }]}>YOUR JOURNEY</Text>
            <Animated.View style={pillChevronStyle}>
              <Ionicons name="chevron-down" size={13} color={p.gilt} />
            </Animated.View>
          </Pressable>
          {home ? (
            <View style={[styles.chromeBtn, styles.chromeBtnEnd]}>
              <Pressable
                onPress={home.onAccount}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Account"
                style={({ pressed }) => [styles.homeAvatar, { borderColor: p.giltSoft, backgroundColor: p.pill, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.homeAvatarText, { color: p.ink }]}>{home.initial}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={openMore} hitSlop={12} style={({ pressed }) => [styles.chromeBtn, styles.chromeBtnEnd, { opacity: pressed ? 0.5 : 1 }]}>
              <Ionicons name="ellipsis-horizontal" size={21} color={p.gilt} />
            </Pressable>
          )}
        </View>
      </View>

      {/* The journey overview: every book on the road, with progress. */}
      <Animated.View
        pointerEvents={overviewOpen ? 'auto' : 'none'}
        style={[styles.overviewBackdrop, overviewBackdropStyle]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOverview(false)} />
      </Animated.View>
      <Animated.View
        pointerEvents={overviewOpen ? 'auto' : 'none'}
        style={[
          styles.overviewCard,
          { top: topBarH + 2, backgroundColor: p.cardBase, borderColor: p.giltSoft, shadowColor: p.shadow },
          overviewCardStyle,
        ]}
      >
        <Text style={[styles.overviewTitle, { color: p.ink }]}>Your journey</Text>
        <Text style={[styles.overviewMeta, { color: p.ink3 }]}>
          {`${chaptersRead} of ${chaptersTotal} ${planMode ? 'days' : 'chapters'} read`}
        </Text>
        <View style={styles.overviewList}>
          {road.sections.map((s, i) => {
            const lit = s.state !== 'upcoming';
            const count = s.state === 'done'
              ? 'Finished'
              : s.state === 'current'
                ? `${s.chaptersDone} of ${s.chapterCount}`
                : `${s.chapterCount} ${s.section.noun === 'day' ? 'days' : 'chapters'}`;
            return (
              <Pressable
                key={s.section.key}
                onPress={() => jumpToBook(s.section.key)}
                style={({ pressed }) => [
                  styles.overviewRow,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.giltLineFaint },
                  { opacity: pressed ? 0.55 : 1 },
                ]}
              >
                <View
                  style={[
                    styles.overviewMark,
                    { borderColor: lit ? p.gilt : p.giltSoft },
                    s.state === 'done' && { backgroundColor: p.gilt },
                  ]}
                />
                <View style={styles.overviewText}>
                  <Text style={[styles.overviewBook, { color: lit ? p.ink : p.ink2 }]} numberOfLines={1}>
                    {s.section.title}
                  </Text>
                  {s.state === 'current' ? (
                    <View style={[styles.overviewTrack, { backgroundColor: p.giltLineFaint }]}>
                      <View
                        style={[
                          styles.overviewFill,
                          { backgroundColor: p.gilt, width: `${Math.max(4, (s.chaptersDone / s.chapterCount) * 100)}%` },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.overviewCount, { color: s.state === 'current' ? p.gilt : p.ink3 }]}>{count}</Text>
              </Pressable>
            );
          })}
        </View>
        {home ? (
          <View style={[styles.overviewFooter, { borderTopColor: p.giltLineFaint }]}>
            <Pressable
              onPress={() => { setOverview(false); router.push('/journey/new'); }}
              hitSlop={8}
              style={({ pressed }) => [styles.overviewLink, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={[styles.overviewLinkText, { color: p.gilt }]}>Explore other plans</Text>
            </Pressable>
          </View>
        ) : null}
      </Animated.View>

      {/* Back to today: always at the bottom, pointing the way today went. */}
      {jumpDir && (
        <Animated.View
          key={jumpDir}
          entering={FadeIn.duration(180)}
          pointerEvents="box-none"
          style={[styles.jumpZone, { bottom: insets.bottom + 16 + tabClear }]}
        >
          <View style={[styles.jumpLift, { shadowColor: p.shadow }]}>
            <Pressable onPress={jumpToToday} style={({ pressed }) => [styles.jump, { opacity: pressed ? 0.8 : 1 }]}>
              <BlurView intensity={30} tint={p.glassTint} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: p.glassWash }]} />
              <Ionicons name={jumpDir === 'up' ? 'arrow-up' : 'arrow-down'} size={15} color={p.accent} />
              <Text style={[styles.jumpText, { color: p.accent }]}>Today</Text>
              <View style={[styles.jumpEdge, { borderColor: p.glassEdge }]} pointerEvents="none" />
            </Pressable>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// ── A book's opening: a title page printed straight on the paper, no box
// (only today's card stands high). The road arrives at the ornament's lozenge,
// filled once the book is reached, then breaks for the type. ──────────────
function BookPlate({
  view,
  p,
  first,
  focus,
  fadeTitle = false,
  fadeSubtitle = false,
}: {
  view: PathSectionView;
  p: Pal;
  first: boolean;
  focus: SharedValue<number>;
  /** An open stop card covers these lines: they clear away while it does. */
  fadeTitle?: boolean;
  fadeSubtitle?: boolean;
}) {
  const { section, state } = view;
  const reached = state === 'done' || state === 'current';
  const head = (
    <>
      {/* The first book opens under the top bar with nothing to land on it;
          every later title page keeps the ornament the road arrives at. */}
      {!first && (
        <View style={styles.plateOrn}>
          <View style={[styles.plateOrnRule, { backgroundColor: p.giltSoft }]} />
          <View style={[styles.plateOrnLozenge, { borderColor: p.gilt }, reached && { backgroundColor: p.gilt }]} />
          <View style={[styles.plateOrnRule, { backgroundColor: p.giltSoft }]} />
        </View>
      )}
      <WrapText
        text={section.title}
        style={[styles.plateTitle, { color: p.ink }, first && { marginTop: 0 }]}
        maxLines={2}
      />
    </>
  );
  const sub = <WrapText text={section.subtitle} style={[styles.plateSubtitle, { color: p.ink2 }]} maxLines={2} />;
  return (
    <View style={styles.plateZone}>
      {fadeTitle ? <FocusFade focus={focus} style={styles.plateFade}>{head}</FocusFade> : head}
      {fadeSubtitle ? <FocusFade focus={focus} style={styles.plateFade}>{sub}</FocusFade> : sub}
    </View>
  );
}

// A stop the open card covers clears away with the focus, so nothing is left
// half-cut by the card's edge. Untappable while it does.
function FocusFade({
  focus,
  style,
  children,
}: {
  focus: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const fade = useAnimatedStyle(() => ({ opacity: 1 - focus.value }));
  return (
    <Animated.View pointerEvents="none" style={[style, fade]}>
      {children}
    </Animated.View>
  );
}

// A card's quiet action: sentence case in the accent, set like Continue's
// label, with a tap target at least 32 tall.
function ActionLink({
  label,
  onPress,
  p,
  style,
}: {
  label: string;
  onPress: () => void;
  p: Pal;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      style={({ pressed }) => [styles.actionLink, style, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={[styles.actionLinkText, { color: p.accent }]}>{label}</Text>
      <Text style={[styles.actionLinkArrow, { color: p.accent }]}>→</Text>
    </Pressable>
  );
}

// ── One book's stretch of road ──────────────────────────────────────────────
const Segment = memo(function Segment({
  view,
  layout,
  width,
  p,
  road,
  tailExtra,
  first,
  onPressStop,
  onBegin,
  onOpenDay,
  onOpenSpecial,
  onCalloutHeight,
  pop,
  onPopClosed,
  prevBookEnd,
  onPopMeasured,
  viewportH,
  focus,
  today,
  scrollOffset,
  top,
}: {
  view: PathSectionView;
  layout: SegmentLayout;
  width: number;
  p: Pal;
  road: ReadingPathView;
  /** How far the road runs on past the segment, down to the next title page's lozenge. */
  tailExtra: number;
  /** The first book: nothing above its title, so the road starts at its first stop. */
  first: boolean;
  onPressStop: (node: PathNode) => void;
  onBegin: () => void;
  onOpenDay: (dayIndex: number) => void;
  onOpenSpecial: (node: PathNode) => void;
  onCalloutHeight: (h: number) => void;
  /** The stop whose small card is open, when it is in this book. */
  pop: PopState | null;
  onPopClosed: (id: number) => void;
  /** The previous book's last chapter ("Mark 16"), what this book's first stop opens after. */
  prevBookEnd: string | null;
  /** A stop's small card has measured itself and asks where to open. */
  onPopMeasured: (id: number, key: string, r: StopCardRects) => void;
  viewportH: number;
  focus: SharedValue<number>;
  today: TodayExtras;
  /** The road's scroll offset, for drawing only the road tiles near the screen (Android). */
  scrollOffset: SharedValue<number>;
  /** This segment's top in scroll-content coordinates; null until measured. */
  top: number | null;
}) {
  const { placed, height } = layout;
  const center = width / 2;
  // The title pages have no box, so the tail runs on into the next one and
  // ends exactly on its ornament's lozenge.
  const svgH = height + tailExtra;

  // The road: solid gilt through the last stop reached, a dotted trail after
  // it (the way still to walk). It starts at the title page above, ends at the milestone, and below the
  // milestone's label a tail carries on into the next book's plate.
  const lampAt = placed.findIndex(pl => pl.node.key === road.lampKey);
  // Today's chapter is read: the light stays on it (done), and tomorrow's
  // stop waits on the road like any stop ahead.
  const resting = road.restingUntilTomorrow && view.isActive;
  const waiting = (node: PathNode) => resting && node.kind === 'chapter' && node.state === 'current';
  // Today's card adds a second point, at its foot: the road goes in at the
  // card's top edge and comes out at its foot, straight down (hidden under
  // the card between).
  const points: RoadPoint[] = first ? [] : [{ x: center, y: 0, vertical: true }];
  const pointOf: number[] = [];
  placed.forEach((pl, i) => {
    pointOf[i] = points.length;
    // The first book's road starting at today's card starts at its foot: a
    // point at its top edge would show the road's round cap above the card.
    const skipTop = first && i === 0 && i === lampAt && layout.lampFoot != null;
    if (!skipTop) points.push({ x: pl.x, y: pl.y, vertical: lampAt >= 0 && (i === lampAt || i === lampAt - 1) });
    if (i === lampAt && layout.lampFoot != null) points.push({ x: pl.x, y: layout.lampFoot, vertical: true });
  });
  const legs = roadLegs(points);
  let lastLit = -1;
  placed.forEach((pl, i) => { if (isReached(pl.node) && !waiting(pl.node)) lastLit = i; });
  const end = placed[placed.length - 1];
  const milestoneDone = end.node.kind === 'milestone' && isReached(end.node);
  // The gilt gives way to the dotted trail at the last stop reached itself.
  const litEnd = lastLit < 0 ? 0 : pointOf[lastLit];
  const litPath = roadPath(points, legs, 0, litEnd);
  const aheadPath = roadPath(points, legs, litEnd, points.length - 1);
  // Clear of the milestone's label (it sits 12 under the medallion).
  const tailTop = end.y + end.h / 2 + LABEL_H + 8;
  const tailPath = tailTop < svgH ? `M ${center} ${tailTop} L ${center} ${svgH}` : '';

  const current = lampAt >= 0 ? placed[lampAt] : null;
  // At rest today's card names tomorrow's chapter too (its title is the teaser).
  const next = resting ? placed.find(pl => waiting(pl.node))?.node ?? null : null;
  const milestone = placed.find(pl => pl.node.kind === 'milestone' && pl.node.state === 'done') ?? null;
  const popped = pop ? placed.find(pl => pl.node.key === pop.key) ?? null : null;
  // What a closed chapter opens after: the chapter before it on the road.
  const prevStopLabel = (node: PathNode) => {
    if (node.kind !== 'chapter') return null;
    const at = view.nodes.indexOf(node);
    for (let i = at - 1; i >= 0; i--) {
      const before = view.nodes[i];
      // On the reader's own plan, by day ("Opens after Day 4"); on a book
      // they haven't started, by chapter, so it can't read as their day.
      if (before.kind === 'chapter') return view.isActive && before.sealIsDay ? `Day ${before.seal}` : before.label;
    }
    return prevBookEnd;
  };

  // No text sits on the road (diamond labels stand beside it), so it only
  // breaks for an open stop's card. Between today's card and the lamp it runs
  // on unbroken, from the pointer's tip to the halo.
  const coveredNow = pop?.ready ? pop.hidden : [];
  const gaps: { x: number; y: number; w: number; h: number }[] = [];
  // While a stop's card is open, the road between the stop and the card's
  // edge goes (the card's full width), so the pointer reads as coming out of
  // the stop with no road beside it.
  if (popped && pop?.ready && pop.below != null) {
    const g = stopCardGeometry(popped);
    const edge = pop.below ? popped.y + popped.h / 2 + labelUnder(popped.node) : popped.y - popped.h / 2;
    const cardEdge = pop.below ? g.tipBelow + POP_HANG : g.tipAbove - POP_HANG;
    const cardW = Math.min(260, width - 48);
    gaps.push({ x: (width - cardW) / 2, y: Math.min(edge, cardEdge) - 1, w: cardW, h: Math.abs(cardEdge - edge) + 2 });
  }
  // The road stops at the rims of open (unread) stops instead of running
  // under their paper (so no line shows through a token's edge or shadow),
  // and at the lamp it stops at the halo. (Bronze seals cover it themselves.)
  const holes = placed.filter(pl =>
    !coveredNow.includes(pl.node.key) &&
    (pl.node.kind === 'milestone' ||
      (pl.node.kind === 'chapter' && (pl.node.state === 'locked' || waiting(pl.node))) ||
      ((pl.node.kind === 'quiz' || pl.node.kind === 'detour') && pl.node.state !== 'done')),
  );
  const maskId = `road-${view.section.key}`;

  return (
    <View style={{ height }}>
      {milestone && (
        <View
          pointerEvents="none"
          style={[styles.abs, {
            left: milestone.x - MILESTONE_GLOW_R,
            top: milestone.y - MILESTONE_GLOW_R,
            width: MILESTONE_GLOW_R * 2,
            height: MILESTONE_GLOW_R * 2,
            opacity: 0.8,
          }]}
        >
          <GlowDisc r={MILESTONE_GLOW_R} p={p} id={`seal-glow-${view.section.key}`} />
        </View>
      )}
      {/* Today's light sits behind its card. At rest it is still and dimmer:
          nothing is waiting to be read. */}
      {current && layout.lampFoot != null && (resting ? (
        <View
          pointerEvents="none"
          style={[styles.abs, {
            left: current.x - GLOW_R,
            top: (current.y + layout.lampFoot) / 2 - GLOW_R,
            width: GLOW_R * 2,
            height: GLOW_R * 2,
            opacity: p.glowMin,
          }]}
        >
          <GlowDisc r={GLOW_R} p={p} id={`lamp-glow-${view.section.key}`} />
        </View>
      ) : (
        <LampGlow x={current.x} y={(current.y + layout.lampFoot) / 2 - 16} p={p} id={`lamp-glow-${view.section.key}`} />
      ))}

      <RoadSvg
        width={width}
        svgH={svgH}
        maskId={maskId}
        gaps={gaps}
        holes={holes.map(pl => (
          pl.node.kind === 'quiz' || pl.node.kind === 'detour'
            ? { key: pl.node.key, diamond: true, x: pl.x, y: pl.y, size: SPECIAL, rx: SPECIAL_R }
            : { key: pl.node.key, diamond: false, x: pl.x, y: pl.y, size: pl.h, rx: 0 }
        ))}
        ring={popped && pop?.ready ? ringShape(popped) : null}
        aheadPath={aheadPath}
        litPath={litPath}
        tailPath={tailPath}
        milestoneDone={milestoneDone}
        p={p}
        scrollOffset={scrollOffset}
        top={top}
        viewportH={viewportH}
      />

      {placed.map(pl => (
        pop?.ready && pop.hidden.includes(pl.node.key) ? (
          <FocusFade key={pl.node.key} focus={focus} style={StyleSheet.absoluteFill}>
            <RoadStop placed={pl} width={width} p={p} onPress={() => onPressStop(pl.node)} lamp={pl === current} />
          </FocusFade>
        ) : (
          <RoadStop
            key={pl.node.key}
            placed={pl}
            width={width}
            p={p}
            onPress={() => onPressStop(pl.node)}
            bare={pop?.ready === true && popped === pl}
            lamp={pl === current}
          />
        )
      ))}

      {current && current.node.kind === 'chapter' && (
        <TodayCard
          placed={current}
          node={current.node}
          next={next?.kind === 'chapter' ? next : null}
          view={view}
          width={width}
          resting={resting}
          p={p}
          onBegin={onBegin}
          onOpenDay={onOpenDay}
          onHeight={onCalloutHeight}
          extras={today}
        />
      )}

      {popped && pop && (
        <StopCard
          key={`${popped.node.key}:${pop.id}`}
          placed={popped}
          view={view}
          width={width}
          segmentHeight={height}
          prevLabel={prevStopLabel(popped.node)}
          pop={pop}
          viewportH={viewportH}
          focus={focus}
          p={p}
          onMeasured={onPopMeasured}
          onPressStop={onPressStop}
          onOpenDay={onOpenDay}
          onOpenSpecial={onOpenSpecial}
          onClosed={onPopClosed}
        />
      )}
    </View>
  );
});

// ── Light: a soft radial pool that brightens the paper ─────────────────────
function GlowDisc({ r, p, id }: { r: number; p: Pal; id: string }) {
  return (
    <Svg width={r * 2} height={r * 2}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          {GLOW_OFFSETS.map((offset, i) => (
            <Stop key={offset} offset={offset} stopColor={p.glow[i].color} stopOpacity={p.glow[i].opacity} />
          ))}
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
    </Svg>
  );
}

// Today's pool of light, breathing slowly under the lamp. It sits a little
// low, around and below the lamp, so it isn't lost behind the card's shadow.
function LampGlow({ x, y, p, id }: { x: number; y: number; p: Pal; id: string }) {
  const v = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      v.value = 0;
      v.value = withRepeat(withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }), -1, true);
      return () => cancelAnimation(v);
    }, [v]),
  );
  const min = p.glowMin;
  const breathe = useAnimatedStyle(() => ({ opacity: min + (1 - min) * v.value }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.abs, { left: x - GLOW_R, top: y - GLOW_R + 16, width: GLOW_R * 2, height: GLOW_R * 2 }, breathe]}
    >
      <GlowDisc r={GLOW_R} p={p} id={id} />
    </Animated.View>
  );
}

// ── A single stop: a seal, a diamond or a milestone ───────────────────────
function RoadStop({
  placed,
  width,
  p,
  onPress,
  bare = false,
  lamp = false,
}: {
  placed: Placed;
  width: number;
  p: Pal;
  onPress: () => void;
  /** A diamond without its caption (its card is open and names it). */
  bare?: boolean;
  /** Where the light is: today's chapter, or the one read today. */
  lamp?: boolean;
}) {
  const { node, x, y } = placed;

  if (node.kind === 'milestone') {
    const done = node.state === 'done';
    const inner = MILESTONE - MILESTONE_INSET * 2;
    return (
      <>
        {/* Thin outer rule round a token: a thick-and-thin medallion. */}
        <View
          pointerEvents="none"
          style={[
            styles.abs,
            styles.milestoneRing,
            { left: x - MILESTONE / 2, top: y - MILESTONE / 2 },
            done ? { borderColor: p.gilt, opacity: 0.6 } : { borderColor: p.giltSoft },
          ]}
        />
        <Token
          x={x}
          y={y}
          size={inner}
          lip={LIP}
          edge={done ? p.doneEdge : p.aheadEdge}
          edgeRim={done ? undefined : p.lockEdge}
          shadowColor={p.shadow}
          shadowOpacity={done ? 0.2 : p.openShadowOpacity}
          onPress={onPress}
          accessibilityLabel={done ? `${node.title}, finished` : node.title}
        >
          {done ? (
            <View style={styles.sealClip}>
              <LinearGradient colors={p.doneGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
              <SealSheen color={p.sealSheen} clear={p.sealSheenClear} />
              <View style={[styles.sealInnerRing, { borderColor: p.doneRing }]} />
            </View>
          ) : (
            <>
              <View style={styles.sealClip}>
                <OpenPaper p={p} />
              </View>
              <View style={[styles.openRim, { borderColor: p.lockEdge }]} />
            </>
          )}
          <Text style={[styles.milestoneLetter, { color: done ? p.doneInk : p.gilt }]}>{node.initial}</Text>
        </Token>
        <Text
          style={[styles.eyebrow, styles.milestoneTitle, { top: y + MILESTONE / 2 + 12, color: p.gilt }]}
          numberOfLines={1}
        >
          {node.title.toUpperCase()}
        </Text>
      </>
    );
  }

  if (node.kind === 'chapter') {
    // Today's stop is drawn by its card (the coin on its top edge).
    if (lamp) return null;
    return <ChapterSeal node={node} x={x} y={y} p={p} onPress={onPress} />;
  }

  // Quiz and detour: a diamond with a small two-line label beside it, like a
  // station name on a map: what it is, then the passage. Upright type only
  // (small italic is hard to read); the name a step darker once it's reached.
  const right = (placed.side ?? 'right') === 'right';
  const off = SPECIAL_H / 2 + SPECIAL_LABEL_GAP;
  const align = right ? 'left' : 'right';
  return (
    <>
      <SpecialDiamond node={node} x={x} y={y} p={p} onPress={onPress} />
      {bare ? null : (
        <View
          style={[
            styles.specialLabel,
            { top: y - SPECIAL_H / 2, height: SPECIAL_H },
            right
              ? { left: x + off, width: Math.max(0, width - 16 - x - off), alignItems: 'flex-start' }
              : { left: 16, width: Math.max(0, x - off - 16), alignItems: 'flex-end' },
          ]}
          pointerEvents="none"
        >
          <Text
            style={[styles.specialLabelText, { color: node.state === 'locked' ? p.ink2 : p.ink, textAlign: align }]}
            numberOfLines={1}
          >
            {node.label}
          </Text>
          <Text style={[styles.specialDetail, { color: p.ink3, textAlign: align }]} numberOfLines={1}>
            {node.detail}
          </Text>
        </View>
      )}
    </>
  );
}

// A round stop with a coin's thickness: its face sits LIP above a darker edge,
// and sinks onto it (a touch smaller) while pressed. The shadow
// is cast by the edge, the token's lowest layer. The face's children are its
// fill and number, laid out in a size × size circle.
function Token({
  x,
  y,
  size,
  lip,
  edge,
  edgeRim,
  shadowColor,
  shadowOpacity,
  shadowRadius = 3,
  shadowY = 2,
  elevation = 2,
  onPress,
  accessibilityLabel,
  children,
}: {
  x: number;
  y: number;
  size: number;
  lip: number;
  edge: string;
  /** A hairline round the edge, so an ivory token's underside has a crisp line. */
  edgeRim?: string;
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius?: number;
  shadowY?: number;
  elevation?: number;
  onPress: () => void;
  accessibilityLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size + lip }]}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.tokenEdge,
              {
                top: lip,
                width: size,
                height: size,
                backgroundColor: edge,
                borderWidth: edgeRim ? 1 : 0,
                borderColor: edgeRim,
                shadowColor,
                shadowOpacity,
                shadowRadius,
                shadowOffset: { width: 0, height: shadowY },
                elevation,
              },
            ]}
          />
          {/* Same elevation as the edge, so Android keeps it drawn on top. */}
          <View
            style={[
              styles.tokenFace,
              { width: size, height: size, elevation, transform: [{ translateY: pressed ? lip : 0 }, { scale: pressed ? 0.96 : 1 }] },
            ]}
          >
            {children}
          </View>
        </>
      )}
    </Pressable>
  );
}

function ChapterSeal({
  node,
  x,
  y,
  p,
  onPress,
}: {
  node: Extract<PathNode, { kind: 'chapter' }>;
  x: number;
  y: number;
  p: Pal;
  onPress: () => void;
}) {
  const done = node.state === 'done';
  return (
    <Token
      x={x}
      y={y}
      size={DOT}
      lip={LIP}
      edge={done ? p.doneEdge : p.aheadEdge}
      edgeRim={done ? undefined : p.lockEdge}
      shadowColor={p.shadow}
      shadowOpacity={done ? 0.22 : p.openShadowOpacity}
      onPress={onPress}
      accessibilityLabel={`${node.sealIsDay ? `Day ${node.seal}, ` : ''}${node.label}${done ? ', read' : ''}`}
    >
      {done ? (
        <View style={styles.sealClip}>
          <LinearGradient colors={p.doneGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          <SealSheen color={p.sealSheen} clear={p.sealSheenClear} />
          <View style={[styles.sealInnerRing, { borderColor: p.doneRing }]} />
        </View>
      ) : (
        <>
          <View style={styles.sealClip}>
            <OpenPaper p={p} />
          </View>
          <View style={[styles.openRim, { borderColor: p.lockEdge }]} />
        </>
      )}
      {node.sealIsDay ? (
        <Text style={[styles.sealDay, { color: done ? p.doneInk : p.lockedInk }]}>DAY</Text>
      ) : null}
      <Text style={[styles.sealNumber, node.seal.length > 2 && styles.sealNumberLong, node.sealIsDay && styles.sealNumberUnderDay, { color: done ? p.doneInk : p.lockedInk }]}>{node.seal}</Text>
    </Token>
  );
}

// An unread stop is a raised paper token: ivory at the top, warming below.
function OpenPaper({ p }: { p: Pal }) {
  return (
    <LinearGradient colors={p.openFill} start={{ x: 0.25, y: 0 }} end={{ x: 0.75, y: 1 }} style={StyleSheet.absoluteFill} />
  );
}

// A struck seal is domed: one soft light across it from the upper left.
function SealSheen({ color, clear }: { color: string; clear: string }) {
  return (
    <LinearGradient
      colors={[color, clear]}
      start={{ x: 0.3, y: 0 }}
      end={{ x: 0.5, y: 0.6 }}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
}

// A quiz or detour: the printer's lozenge, enlarged, with the same thickness
// as the round stops (its edge is a second lozenge LIP below, so the lip shows
// as a V under the bottom tip). The turned square's local diagonal runs screen
// top to bottom, so its light falls from the top like the seals'.
function SpecialDiamond({
  node,
  x,
  y,
  p,
  onPress,
}: {
  node: Extract<PathNode, { kind: 'quiz' | 'detour' }>;
  x: number;
  y: number;
  p: Pal;
  onPress: () => void;
}) {
  const done = node.state === 'done';
  const open = node.state === 'open';
  // Ready to play: its glyph takes the accent, so it reads as waiting for you.
  const ink = done ? p.doneInk : open ? p.accent : p.gilt;
  // A turned square's shadow turns with it: this offset lands straight down.
  const drop = 2 * Math.SQRT1_2;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`${node.label}, ${node.detail}`}
      style={[styles.abs, styles.diamondBox, { left: x - SPECIAL_H / 2, top: y - SPECIAL_H / 2 }]}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.diamond,
              {
                top: (SPECIAL_H - SPECIAL) / 2 + LIP,
                backgroundColor: done ? p.doneEdge : p.aheadEdge,
                borderWidth: done ? 0 : 1,
                borderColor: p.lockEdge,
                shadowColor: p.shadow,
                shadowOpacity: done ? 0.2 : p.openShadowOpacity,
                shadowRadius: 3,
                shadowOffset: { width: drop, height: drop },
                elevation: 2,
              },
            ]}
          />
          <View
            style={[
              styles.diamond,
              { elevation: 2, transform: [{ translateY: pressed ? LIP : 0 }, { rotate: '45deg' }] },
            ]}
          >
            <View style={styles.diamondClip}>
              <LinearGradient
                colors={done ? p.doneGrad : p.openFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </View>
            {/* Open (its chapter read, not yet played): a full gilt rim.
                Locked: the fine rim of the road ahead. */}
            {done ? null : (
              <View
                style={[
                  styles.diamondRim,
                  open ? { borderColor: p.gilt, borderWidth: 1.5 } : { borderColor: p.lockEdge, borderWidth: 1 },
                ]}
              />
            )}
          </View>
          <View style={[styles.diamondGlyph, { transform: [{ translateY: pressed ? LIP : 0 }] }]} pointerEvents="none">
            {node.kind === 'quiz' ? (
              <Text style={[styles.quizGlyph, { color: ink }]}>?</Text>
            ) : (
              <Ionicons name="trail-sign-outline" size={17} color={ink} />
            )}
          </View>
        </>
      )}
    </Pressable>
  );
}

// ── Today's card: today's stop itself, set on the road. It says what today
// is (the chapter's title and its hook, the reason to read) and holds the one
// button, Continue. Once the day is done it says so, names tomorrow, and
// offers Read ahead. ─────────────────────────────────────────────────────────
function TodayCard({
  placed,
  node,
  next,
  view,
  width,
  resting,
  p,
  onBegin,
  onOpenDay,
  onHeight,
  extras,
}: {
  placed: Placed;
  node: Extract<PathNode, { kind: 'chapter' }>;
  /** At rest: tomorrow's chapter, named as the teaser. */
  next: Extract<PathNode, { kind: 'chapter' }> | null;
  view: PathSectionView;
  width: number;
  resting: boolean;
  p: Pal;
  onBegin: () => void;
  onOpenDay: (dayIndex: number) => void;
  onHeight: (h: number) => void;
  extras: TodayExtras;
}) {
  const cardW = todayCardWidth(width);
  const left = placed.x - cardW / 2;

  const caps = node.label.toUpperCase();
  const day = node.dayIndex;
  let eyebrow = `TODAY · ${caps}`;
  let title = node.theme ?? node.label;
  let sub: string | null = node.hook;
  let open: { label: string; onPress: () => void } | null = null;
  let link: { label: string; onPress: () => void } | null = null;
  let later: ReadLaterOffer | null = null;
  if (day == null) {
    eyebrow = 'COMING SOON';
    title = node.label;
    sub = `The guide for this ${view.section.noun ?? 'chapter'} is still being written.`;
  } else if (view.isActive && resting) {
    eyebrow = `${caps} · DONE`;
    title = 'Until tomorrow';
    sub = next ? `Next: ${next.theme ?? next.label}` : null;
    if (next?.dayIndex != null) {
      const ahead = next.dayIndex;
      link = { label: 'Read ahead', onPress: () => onOpenDay(ahead) };
    }
  } else if (view.isActive) {
    open = { label: view.chaptersDone > 0 ? 'Continue' : 'Begin', onPress: () => onOpenDay(day) };
    if (extras.minutes != null) eyebrow = `${eyebrow} · ${extras.minutes} MIN`;
    later = extras.readLater;
  } else if (view.chaptersDone > 0) {
    // A book the reader paused for a short plan: pick it back up.
    open = { label: 'Continue', onPress: onBegin };
  } else {
    eyebrow = `START HERE · ${caps}`;
    open = { label: 'Begin', onPress: onBegin };
  }

  return (
    <View
      onLayout={e => onHeight(e.nativeEvent.layout.height)}
      style={[styles.todayCard, { left, width: cardW, top: placed.y, backgroundColor: p.plate[1], shadowColor: p.shadow }]}
    >
      <View style={styles.popClip}>
        <LinearGradient colors={p.plate} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={[styles.popHighlight, { backgroundColor: p.cardHighlight }]} pointerEvents="none" />
        <Text style={[styles.eyebrow, styles.popEyebrow, { color: p.gilt }]} numberOfLines={1}>{eyebrow}</Text>
        <WrapText text={title} style={[styles.todayTitle, { color: p.ink }]} maxLines={2} />
        {sub ? <WrapText text={sub} style={[styles.popTeaser, { color: p.ink2 }]} maxLines={3} /> : null}
        {open ? (
          // Today's stop itself, lit: a big round tactile key with the
          // day's number (like the stops on the road), domed, with a fine
          // inner ring and a gilt halo. The face sinks onto its darker edge
          // when pressed.
          <Pressable
            onPress={open.onPress}
            accessibilityRole="button"
            accessibilityLabel={`${open.label}, ${node.sealIsDay ? `Day ${node.seal}, ` : ''}${node.label}`}
            style={styles.dayKeyWrap}
          >
            {({ pressed }) => (
              <View style={styles.dayKeyHalo}>
                <View style={[styles.dayKeyHaloRing, { borderColor: p.gilt }]} pointerEvents="none" />
                <View style={[styles.dayKeyEdge, { backgroundColor: p.ctaEdge, shadowColor: p.lampShadow }]}>
                  <View style={[styles.dayKey, { backgroundColor: p.cta, transform: [{ translateY: pressed ? 4 : 0 }] }]}>
                    <SealSheen color="rgba(255,255,255,0.30)" clear="rgba(255,255,255,0)" />
                    <View style={styles.dayKeyRing} pointerEvents="none" />
                    {node.sealIsDay ? <Text style={[styles.dayKeyDay, { color: p.onCta }]}>DAY</Text> : null}
                    <Text style={[styles.dayKeyNumber, node.seal.length > 2 && styles.dayKeyNumberLong, node.sealIsDay && styles.dayKeyNumberUnderDay, { color: p.onCta }]}>{node.seal}</Text>
                  </View>
                </View>
              </View>
            )}
          </Pressable>
        ) : null}
        {link ? <ActionLink label={link.label} onPress={link.onPress} p={p} style={styles.popLink} /> : null}
        {later?.kind === 'offer' ? (
          <Pressable
            onPress={() => { Haptics.selectionAsync(); later.onPress(); }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${later.lead} ${later.action}`}
            style={({ pressed }) => [styles.readLater, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Text style={[styles.readLaterText, { color: p.ink3 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {`${later.lead} `}
              <Text style={{ color: p.accent }}>{later.action}</Text>
            </Text>
          </Pressable>
        ) : later?.kind === 'set' ? (
          <View style={styles.readLater}>
            <Text style={[styles.readLaterText, { color: p.ink3 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {later.label}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.popEdge, { borderColor: p.cardEdge }]} pointerEvents="none" />
    </View>
  );
}

// ── A stop's small card: the Today card's paper, a size down and without the
// inner frame, grown out of the stop it points at. ──────────────────────────
// How far the pointer's tip hangs past the card's edge (POINTER / √2).
const POP_HANG = POINTER_HANG;
// A card's motion starts this long after the render that places it (two
// frames), so the heavy frame that render causes lands before the motion.
const POP_START_DELAY = 34;

// What hangs under a stop that a card opening below must clear: a
// milestone's title. (A diamond's caption is hidden while its card is open.)
function labelUnder(node: PathNode): number {
  return node.kind === 'milestone' ? LABEL_H : 0;
}

// A stop's selected ring and where its card's pointer stands. The ring
// leaves the lamp halo's 10pt gap (1.5pt line); the pointer's tip stands 6
// clear of the ring, or of a milestone's title when the card opens below.
function stopCardGeometry(pl: Placed) {
  const diamond = pl.node.kind === 'quiz' || pl.node.kind === 'detour';
  const ringD = (diamond ? SPECIAL : pl.h) + 23;
  // A turned square's tip, less what its 15pt corner radius rounds off.
  const ringReach = diamond ? ringD / Math.SQRT2 - 15 * (Math.SQRT2 - 1) : ringD / 2;
  const reachBelow = Math.max(ringReach, pl.h / 2 + labelUnder(pl.node));
  return {
    diamond,
    ringD,
    reachAbove: ringReach,
    reachBelow,
    tipAbove: pl.y - ringReach - 6,
    tipBelow: pl.y + reachBelow + 6,
  };
}

// The selected ring's shape in the road's mask, so the road stops at the ring
// as it stops at the lamp's halo. It is never animated: any change to the
// mask redraws the whole book's road (a tall masked SVG), so it changes once,
// in the frame before the card moves, never during the motion.
// ── The road's SVG. iOS draws a book's whole road in one Svg. On Android,
// react-native-svg renders each Svg into one full-size software bitmap (Acts
// is ~8,000px tall on a 1080p phone, ~35 MB) and a mask redraw allocates three
// more of that size, so tapping a stop stuttered and Home held ~100 MB. There
// the road is cut into tiles that share one coordinate space (viewBox), and
// only the tiles near the screen are drawn. Same picture, a fraction of the
// memory, and a stop's card redraws only the tiles it touches.
type RoadHole = { key: string; diamond: boolean; x: number; y: number; size: number; rx: number };
type RoadGap = { x: number; y: number; w: number; h: number };
type RoadSvgProps = {
  width: number;
  svgH: number;
  maskId: string;
  gaps: RoadGap[];
  holes: RoadHole[];
  ring: RoadHole | null;
  aheadPath: string;
  litPath: string;
  tailPath: string;
  milestoneDone: boolean;
  p: Pal;
  scrollOffset: SharedValue<number>;
  top: number | null;
  viewportH: number;
};

const ROAD_TILE_H = 1024;
const ROAD_TILE_STEP = ROAD_TILE_H / 2;

function ringShape(placed: Placed): RoadHole {
  const { diamond, ringD } = stopCardGeometry(placed);
  return { key: 'ring', diamond, x: placed.x, y: placed.y, size: ringD, rx: diamond ? 15 : 0 };
}

function HoleShape({ h }: { h: RoadHole }) {
  return h.diamond ? (
    <Rect
      x={h.x - h.size / 2}
      y={h.y - h.size / 2}
      width={h.size}
      height={h.size}
      rx={h.rx}
      transform={`rotate(45 ${h.x} ${h.y})`}
      fill="#000000"
    />
  ) : (
    <Circle cx={h.x} cy={h.y} r={h.size / 2} fill="#000000" />
  );
}

function RoadContent({ id, width, svgH, gaps, holes, ring, aheadPath, litPath, tailPath, milestoneDone, p }: {
  id: string;
  width: number;
  svgH: number;
  gaps: RoadGap[];
  holes: RoadHole[];
  ring: RoadHole | null;
  aheadPath: string;
  litPath: string;
  tailPath: string;
  milestoneDone: boolean;
  p: Pal;
}) {
  return (
    <>
      <Defs>
        <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={svgH}>
          <Rect x={0} y={0} width={width} height={svgH} fill="#FFFFFF" />
          {gaps.map((g, i) => (
            <Rect key={`gap-${i}`} x={g.x} y={g.y} width={g.w} height={g.h} fill="#000000" />
          ))}
          {holes.map(h => <HoleShape key={h.key} h={h} />)}
          {ring ? <HoleShape h={ring} /> : null}
        </Mask>
      </Defs>
      <G mask={`url(#${id})`}>
        {aheadPath ? (
          <Path d={aheadPath} stroke={p.roadAhead} strokeWidth={TRAIL_W} strokeDasharray={TRAIL_DASH} strokeLinecap="round" fill="none" />
        ) : null}
        {litPath ? (
          <Path d={litPath} stroke={p.gilt} strokeWidth={ROAD_W} strokeOpacity={0.9} strokeLinecap="round" fill="none" />
        ) : null}
        {tailPath ? (
          milestoneDone ? (
            <Path d={tailPath} stroke={p.gilt} strokeWidth={ROAD_W} strokeOpacity={0.9} strokeLinecap="round" fill="none" />
          ) : (
            <Path d={tailPath} stroke={p.roadAhead} strokeWidth={TRAIL_W} strokeDasharray={TRAIL_DASH} strokeLinecap="round" fill="none" />
          )
        ) : null}
      </G>
    </>
  );
}

function RoadSvg(props: RoadSvgProps) {
  const { width, svgH, maskId } = props;
  if (Platform.OS !== 'android') {
    return (
      <Svg width={width} height={svgH} style={styles.roadSvg} pointerEvents="none">
        <RoadContent id={maskId} {...props} />
      </Svg>
    );
  }
  return <RoadTiles {...props} />;
}

function RoadTiles({ width, svgH, maskId, gaps, holes, ring, aheadPath, litPath, tailPath, milestoneDone, p, scrollOffset, top, viewportH }: RoadSvgProps) {
  // Re-render only when the scroll crosses half a tile, not per frame.
  const [step, setStep] = useState(0);
  useAnimatedReaction(
    () => Math.floor(scrollOffset.value / ROAD_TILE_STEP),
    (next, prev) => {
      if (next !== prev) runOnJS(setStep)(next);
    },
  );
  const y = step * ROAD_TILE_STEP;
  // A screen and a half of road drawn either side of what's showing.
  const from = y - viewportH * 1.5;
  const to = y + ROAD_TILE_STEP + viewportH * 2.5;
  const tiles: { top: number; h: number }[] = [];
  for (let t = 0; t < svgH; t += ROAD_TILE_H) {
    const h = Math.min(ROAD_TILE_H, svgH - t);
    // Until this book has a position, draw its first screens (the jump to
    // today re-renders it once it lands).
    const near = top == null ? t < viewportH * 3 : top + t + h > from && top + t < to;
    if (near) tiles.push({ top: t, h });
  }
  return (
    <View pointerEvents="none" style={[styles.roadSvg, { width, height: svgH }]}>
      {tiles.map(tile => {
        const lo = tile.top - 40;
        const hi = tile.top + tile.h + 40;
        const inTile = (y0: number, y1: number) => y1 >= lo && y0 <= hi;
        const tileGaps = gaps.filter(g => inTile(g.y, g.y + g.h));
        const reach = (h: RoadHole) => h.size;
        const tileHoles = holes.filter(h => inTile(h.y - reach(h), h.y + reach(h)));
        const tileRing = ring && inTile(ring.y - ring.size, ring.y + ring.size) ? ring : null;
        return (
          <RoadTile
            key={tile.top}
            id={`${maskId}-${tile.top}`}
            tileTop={tile.top}
            tileH={tile.h}
            width={width}
            svgH={svgH}
            p={p}
            sig={JSON.stringify([tileGaps, tileHoles, tileRing, aheadPath, litPath, tailPath, milestoneDone, p.gilt, p.roadAhead])}
            gaps={tileGaps}
            holes={tileHoles}
            ring={tileRing}
            aheadPath={aheadPath}
            litPath={litPath}
            tailPath={tailPath}
            milestoneDone={milestoneDone}
          />
        );
      })}
    </View>
  );
}

const RoadTile = memo(
  function RoadTile({ id, tileTop, tileH, width, svgH, gaps, holes, ring, aheadPath, litPath, tailPath, milestoneDone, p }: {
    id: string;
    tileTop: number;
    tileH: number;
    width: number;
    svgH: number;
    sig: string;
    gaps: RoadGap[];
    holes: RoadHole[];
    ring: RoadHole | null;
    aheadPath: string;
    litPath: string;
    tailPath: string;
    milestoneDone: boolean;
    p: Pal;
  }) {
    return (
      <Svg
        width={width}
        height={tileH}
        viewBox={`0 ${tileTop} ${width} ${tileH}`}
        style={[styles.roadSvg, { top: tileTop }]}
      >
        <RoadContent
          id={id}
          width={width}
          svgH={svgH}
          gaps={gaps}
          holes={holes}
          ring={ring}
          aheadPath={aheadPath}
          litPath={litPath}
          tailPath={tailPath}
          milestoneDone={milestoneDone}
          p={p}
        />
      </Svg>
    );
  },
  (a, b) => a.sig === b.sig && a.tileTop === b.tileTop && a.tileH === b.tileH && a.width === b.width && a.svgH === b.svgH && a.id === b.id,
);

// What a stop takes up on the page, with its label: a diamond's label beside
// it, a milestone's title under it. Segment coordinates.
function stopExtent(pl: Placed, width: number): { top: number; bottom: number; left: number; right: number } {
  const { node, x, y, h } = pl;
  switch (node.kind) {
    case 'quiz':
    case 'detour':
      return pl.side === 'left'
        ? { top: y - SPECIAL_H / 2, bottom: y + SPECIAL_H / 2, left: Math.max(16, x - SPECIAL_H / 2 - SPECIAL_LABEL_GAP - 130), right: x + SPECIAL_H / 2 }
        : { top: y - SPECIAL_H / 2, bottom: y + SPECIAL_H / 2, left: x - SPECIAL_H / 2, right: Math.min(width - 16, x + SPECIAL_H / 2 + SPECIAL_LABEL_GAP + 130) };
    case 'milestone':
      return { top: y - h / 2, bottom: y + h / 2 + LABEL_H, left: 16, right: width - 16 };
    default:
      return { top: y - h / 2, bottom: y + h / 2, left: x - h / 2, right: x + h / 2 };
  }
}

/** The open stop card: where it is in opening, and on which side of its stop. */
type PopState = {
  /** This opening (a stop tapped again opens a new one). */
  id: number;
  key: string;
  closing: boolean;
  /** Null until the card has measured itself and been placed. */
  below: boolean | null;
  /** Placed, and the road has finished any scroll: the card may grow. */
  ready: boolean;
  /** Stops, labels and title-page lines the card covers: they clear away while it is open. */
  hidden: string[];
};

/** A stop card's box on either side of its stop (pointer included) and the
 *  stop's own extent, in segment coordinates. */
type StopCardRects = {
  left: number;
  right: number;
  aboveTop: number;
  aboveBottom: number;
  belowTop: number;
  belowBottom: number;
  /** The pointer's tip, across. */
  tipX: number;
  /** The stop's centre, and its extent with the ring (and a milestone's title). */
  nodeY: number;
  nodeTop: number;
  nodeBottom: number;
};

// A title that wraps to two lines with one word alone on the second is
// narrowed until the lines balance (a longer first line on a near tie).
// WrapText lays each word out with its trailing space, so the box width is
// set from the full widths; the balance is judged on the inked widths.
// Returns null when nothing needs balancing.
function balancedTitleWidth(visual: number[], spaceW: number, maxW: number): number | null {
  const n = visual.length;
  if (n < 2) return null;
  const full = visual.map((w, i) => (i < n - 1 ? w + spaceW : w));
  let lines = 1;
  let line = 0;
  let lastLineWords = 0;
  for (const w of full) {
    if (line > 0 && line + w > maxW + 0.5) {
      lines++;
      line = 0;
      lastLineWords = 0;
    }
    line += w;
    lastLineWords++;
  }
  if (lines !== 2 || lastLineWords !== 1) return null;
  const sum = (a: number[]) => a.reduce((t, w) => t + w, 0);
  const splits: { score: number; box: number }[] = [];
  for (let k = 1; k < n; k++) {
    const firstFull = sum(full.slice(0, k));
    const second = sum(full.slice(k));
    if (firstFull > maxW || second > maxW) continue;
    splits.push({ score: Math.max(firstFull - spaceW, second), box: Math.max(firstFull, second) });
  }
  if (!splits.length) return null;
  const least = Math.min(...splits.map(sp => sp.score));
  // Splits run first-line-shortest to longest: take the last near-best one.
  const pick = splits.filter(sp => sp.score <= least + 6).pop()!;
  return Math.ceil(pick.box) + 1;
}

type StopCardContent = {
  eyebrow: string | null;
  title: string;
  sub: string | null;
  meta: string | null;
  action: { label: string; onPress: () => void } | null;
};

function stopCardContent(
  node: PathNode,
  view: PathSectionView,
  prevLabel: string | null,
  onOpenDay: (dayIndex: number) => void,
  onOpenSpecial: (node: PathNode) => void,
): StopCardContent | null {
  switch (node.kind) {
    case 'chapter': {
      const title = node.theme ?? node.label;
      const opens = view.isActive && node.dayIndex != null;
      const open = opens ? () => onOpenDay(node.dayIndex!) : null;
      if (node.state === 'done') {
        return {
          eyebrow: `${node.label.toUpperCase()} · FINISHED`,
          title,
          sub: null,
          meta: null,
          action: open ? { label: 'Read again', onPress: open } : null,
        };
      }
      if (open) {
        return { eyebrow: node.label.toUpperCase(), title, sub: node.hook, meta: null, action: { label: 'Read ahead', onPress: open } };
      }
      return { eyebrow: null, title, sub: node.hook, meta: prevLabel ? `Opens after ${prevLabel}` : null, action: null };
    }
    case 'quiz':
    case 'detour': {
      const quiz = node.kind === 'quiz';
      // A quiz is just "Quick quiz" and the chapters it covers: its own name
      // (Power match, Rumor mill…) read as a different game each time.
      const eyebrow = (quiz ? node.detail : `${node.label} · ${node.detail}`).toUpperCase();
      const title = quiz ? 'Quick quiz' : node.title;
      const open = () => onOpenSpecial(node);
      if (node.state === 'locked') {
        // It opens once the chapter it follows is read. Dev builds can try it
        // early, so every quiz and detour can be played before it's reached.
        const after = node.key.split(':')[1];
        return {
          eyebrow,
          title,
          sub: null,
          meta: `Opens after ${view.section.bookName} ${after}`,
          action: __DEV__ ? { label: 'Try it now', onPress: open } : null,
        };
      }
      if (node.state === 'done') {
        return { eyebrow: `${eyebrow} · DONE`, title, sub: null, meta: null, action: { label: quiz ? 'Play again' : 'Read again', onPress: open } };
      }
      return {
        eyebrow,
        title,
        sub: quiz ? 'A 90-second game on what you just read. No score, no clock.' : null,
        meta: null,
        action: { label: quiz ? 'Play' : 'Read the detour', onPress: open },
      };
    }
    case 'milestone': {
      const done = node.state === 'done';
      return {
        eyebrow: 'MILESTONE',
        title: done ? view.section.milestone : view.section.goal,
        sub: null,
        meta: `${view.chaptersDone} of ${view.chapterCount} ${view.section.noun === 'day' ? 'days' : 'chapters'} read`,
        action: null,
      };
    }
    default:
      return null;
  }
}

function StopCard({
  placed,
  view,
  width,
  segmentHeight,
  prevLabel,
  pop,
  viewportH,
  focus,
  p,
  onMeasured,
  onPressStop,
  onOpenDay,
  onOpenSpecial,
  onClosed,
}: {
  placed: Placed;
  view: PathSectionView;
  width: number;
  segmentHeight: number;
  prevLabel: string | null;
  pop: PopState;
  viewportH: number;
  focus: SharedValue<number>;
  p: Pal;
  onMeasured: (id: number, key: string, r: StopCardRects) => void;
  onPressStop: (node: PathNode) => void;
  onOpenDay: (dayIndex: number) => void;
  onOpenSpecial: (node: PathNode) => void;
  onClosed: (id: number) => void;
}) {
  const { node, x, y } = placed;
  const key = node.key;
  const { id, below, ready, closing } = pop;
  const cardW = Math.min(260, width - 48);
  // Equal gutters: the card is centred on the screen and only its pointer
  // moves, to sit over the stop (kept 24 clear of the card's corners).
  const left = (width - cardW) / 2;
  const pointerLeft = Math.min(Math.max(x - left - POINTER_BOX / 2, 24), cardW - 24 - POINTER_BOX);
  const { diamond, ringD, reachAbove, reachBelow, tipAbove, tipBelow } = stopCardGeometry(placed);
  const content = stopCardContent(node, view, prevLabel, onOpenDay, onOpenSpecial);

  // Measured once, hidden; then placed (see placeStopCard), and it grows once
  // the road has made room.
  const [cardH, setCardH] = useState<number | null>(null);
  const measured = useRef(false);
  const onLayout = (e: LayoutChangeEvent) => {
    const measuredH = e.nativeEvent.layout.height;
    setCardH(prev => (prev == null || Math.abs(prev - measuredH) > 1 ? measuredH : prev));
    if (measured.current) return;
    measured.current = true;
    onMeasured(id, key, {
      left,
      right: left + cardW,
      aboveTop: tipAbove - POP_HANG - measuredH,
      aboveBottom: tipAbove,
      belowTop: tipBelow,
      belowBottom: tipBelow + POP_HANG + measuredH,
      tipX: left + pointerLeft + POINTER_BOX / 2,
      nodeY: y,
      nodeTop: y - reachAbove,
      nodeBottom: y + reachBelow,
    });
  };

  // A title that would leave one word alone on its last line is narrowed
  // until its two lines balance; the words are measured hidden.
  // The last hidden piece is the first word with its space, to measure a space.
  const words = content ? content.title.split(/\s+/).filter(Boolean) : [];
  const pieces = words.length ? [...words, `${words[0]} `] : [];
  const pieceWidths = useRef<number[]>([]);
  const [titleW, setTitleW] = useState<number | null>(null);
  const onWordLayout = (i: number) => (e: LayoutChangeEvent) => {
    pieceWidths.current[i] = e.nativeEvent.layout.width;
    const ws = pieceWidths.current.slice(0, pieces.length);
    if (ws.length !== pieces.length || ws.some(w => w == null)) return;
    const spaceW = Math.max(0, ws[words.length] - ws[0]);
    setTitleW(balancedTitleWidth(ws.slice(0, words.length), spaceW, cardW - 44));
  };

  // The card grows; the veil and ring ride the shared focus (see ReadingPath).
  const v = useSharedValue(0);
  useEffect(() => {
    if (closing) {
      if (!ready) {
        onClosed(id);
        return;
      }
      v.value = withTiming(0, { duration: 150, easing: Easing.in(Easing.quad) }, finished => {
        if (finished) runOnJS(onClosed)(id);
      });
      return;
    }
    // Lightly damped: it settles with the faintest give, never a bounce.
    if (ready) v.value = withDelay(POP_START_DELAY, withSpring(1, { damping: 24, stiffness: 300, mass: 0.9 }));
  }, [ready, closing, id, onClosed, v]);
  // It grows from its pointer: a little lift toward the stop, a small scale
  // (text never visibly shrinks), and the opacity done early in the motion.
  const lift = below ? -10 : 10;
  const grow = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, v.value * 1.8)),
    transform: [{ translateY: (1 - v.value) * lift }, { scale: 0.92 + 0.08 * v.value }],
  }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: focus.value }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.7 * focus.value,
    transform: [...(diamond ? [{ rotate: '45deg' }] : []), { scale: 0.86 + 0.14 * focus.value }],
  }));

  if (!content) return null;
  const tipX = pointerLeft + POINTER_BOX / 2;
  const origin = below ? [tipX, -POP_HANG, 0] : [tipX, (cardH ?? 0) + POP_HANG, 0];
  const place = below
    ? { top: tipBelow + POP_HANG }
    : { bottom: segmentHeight - (tipAbove - POP_HANG) };

  return (
    <>
      {/* A warm paper wash over the road (a band well past the screen either
          way; any drag closes the card), so the stop and its card stand out
          and the type around them fades rather than smears. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          { left: 0, width, top: y - viewportH - 200, height: viewportH * 2 + 400, backgroundColor: p.veil },
          veilStyle,
        ]}
      />
      {/* The tapped stop, drawn again above the veil, with its ring. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          {
            left: x - ringD / 2,
            top: y - ringD / 2,
            width: ringD,
            height: ringD,
            borderRadius: diamond ? 15 : ringD / 2,
            borderWidth: 1.5,
            borderColor: p.gilt,
          },
          ringStyle,
        ]}
      />
      <RoadStop placed={placed} width={width} p={p} onPress={() => onPressStop(node)} bare />

      <Animated.View
        onLayout={onLayout}
        // The card keeps its own taps: only the paper around it closes it.
        onStartShouldSetResponder={() => true}
        style={[
          styles.popCard,
          place,
          { left, width: cardW, backgroundColor: p.plate[1], shadowColor: p.shadow, transformOrigin: origin },
          grow,
        ]}
      >
        <View style={styles.popClip}>
          <LinearGradient colors={p.plate} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
          <View style={[styles.popHighlight, { backgroundColor: p.cardHighlight }]} pointerEvents="none" />
          <View style={styles.popMeasure} pointerEvents="none">
            {pieces.map((w, i) => (
              <Text key={i} onLayout={onWordLayout(i)} style={styles.popTitleWord}>
                {w}
              </Text>
            ))}
          </View>
          {content.eyebrow ? (
            <WrapText text={content.eyebrow} style={[styles.eyebrow, styles.popEyebrow, { color: p.gilt }]} maxLines={2} />
          ) : null}
          <WrapText
            text={content.title}
            style={[
              styles.popTitle,
              { color: p.ink },
              !content.eyebrow && { marginTop: 0 },
              titleW != null && { width: titleW, alignSelf: 'center' },
            ]}
            maxLines={3}
          />
          {content.sub ? <WrapText text={content.sub} style={[styles.popTeaser, { color: p.ink2 }]} maxLines={3} /> : null}
          {content.meta ? <WrapText text={content.meta} style={[styles.popMeta, { color: p.ink3 }]} maxLines={2} /> : null}
          {content.action ? (
            <ActionLink label={content.action.label} onPress={content.action.onPress} p={p} style={styles.popLink} />
          ) : null}
        </View>
        <View style={[styles.popEdge, { borderColor: p.cardEdge }]} pointerEvents="none" />
        {below ? (
          <View style={[styles.popPointerUpClip, { left: pointerLeft }]} pointerEvents="none">
            <View style={[styles.popPointerUp, { backgroundColor: p.plate[0], borderColor: p.cardEdge }]} />
          </View>
        ) : (
          <View style={[styles.cardPointerClip, { left: pointerLeft }]} pointerEvents="none">
            <View style={[styles.cardPointer, { backgroundColor: p.plate[2], borderColor: p.cardEdge }]} />
          </View>
        )}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  abs: { position: 'absolute' },

  // The one eyebrow: top bar, plates, today's card.
  eyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.6,
    paddingLeft: 2.6, // letterSpacing trails the last letter; this centres it
    textAlign: 'center',
    includeFontPadding: false,
  },

  // Top bar
  topBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  page: { position: 'absolute', top: 0, left: 0, right: 0 },
  barPage: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  barFade: { position: 'absolute', left: 0, right: 0, height: 48 },
  topRow: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
  chromeBtn: { width: 44, height: 44, alignItems: 'flex-start', justifyContent: 'center' },
  chromeBtnEnd: { alignItems: 'flex-end' },
  // the same slim gilt-hairline pill as the day screen's DAY n OF m button
  journeyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingLeft: 16,
    paddingRight: 13,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  journeyPillText: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 1.8, includeFontPadding: false },

  // The journey overview card + its backdrop
  overviewBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20, 13, 6, 0.22)' },
  overviewCard: {
    position: 'absolute',
    left: 20,
    right: 20,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 8,
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  overviewTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 18, textAlign: 'center', includeFontPadding: false },
  overviewMeta: { fontFamily: 'Newsreader_400Regular', fontSize: 14.5, textAlign: 'center', marginTop: 4, includeFontPadding: false },
  overviewList: { marginTop: 14 },
  overviewFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
    paddingTop: 14,
    paddingBottom: 10,
  },
  overviewLink: { paddingVertical: 2 },
  overviewLinkText: { fontFamily: 'Newsreader_500Medium', fontSize: 14.5, includeFontPadding: false },

  // Home mode: the streak chip and the account initial, matching the pill
  homeHeader: { marginTop: 6, marginBottom: 10 },
  homeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  homeChipText: { fontFamily: 'Newsreader_500Medium', fontSize: 14, includeFontPadding: false },
  homeAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeAvatarText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, includeFontPadding: false },
  overviewRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 10 },
  overviewMark: { width: 8, height: 8, borderWidth: 1, transform: [{ rotate: '45deg' }], marginLeft: 2 },
  overviewText: { flex: 1 },
  overviewBook: { fontFamily: 'Newsreader_400Regular', fontSize: 16.5, includeFontPadding: false },
  overviewTrack: { height: 2, borderRadius: 1, marginTop: 8, overflow: 'hidden' },
  overviewFill: { height: 2, borderRadius: 1 },
  overviewCount: { fontFamily: 'Newsreader_500Medium', fontSize: 13, includeFontPadding: false },

  // Book title page: printed on the paper, no box. The road's tail ends on
  // the lozenge's top tip (PLATE_TOP + 7 − 4√2 ≈ PLATE_TOP + 1.3), and the
  // bottom padding is the air before the road resumes.
  plateZone: { alignItems: 'center', paddingHorizontal: 32, paddingTop: PLATE_TOP, paddingBottom: 18 },
  plateOrn: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 14 },
  plateOrnRule: { width: 48, height: StyleSheet.hairlineWidth },
  plateOrnLozenge: { width: 8, height: 8, borderWidth: 1, transform: [{ rotate: '45deg' }] },
  plateTitle: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.6,
    textAlign: 'center',
    marginTop: 14,
    alignSelf: 'stretch',
  },
  plateSubtitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 6,
    alignSelf: 'stretch',
  },

  // The road
  roadSvg: { position: 'absolute', top: 0, left: 0 },

  // Tokens: every round stop is a face on a darker edge (see Token).
  tokenEdge: { position: 'absolute', left: 0, borderRadius: 999 },
  tokenFace: { position: 'absolute', top: 0, left: 0, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  sealClip: { ...StyleSheet.absoluteFillObject, borderRadius: 999, overflow: 'hidden' },
  sealInnerRing: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  // The road ahead: a paper token's fine gilt rim.
  openRim: { ...StyleSheet.absoluteFillObject, borderRadius: 999, borderWidth: 1.25 },
  sealNumber: { fontFamily: 'Newsreader_500Medium', fontSize: 19, includeFontPadding: false, marginTop: -1 },
  // A long seal (a three-digit fallback) sits a size down to fit.
  sealNumberLong: { fontSize: 15, letterSpacing: -0.3 },
  // A day stop reads like a calendar leaf: a small DAY over its number.
  sealDay: { fontFamily: 'Newsreader_500Medium', fontSize: 7.5, letterSpacing: 1.6, marginLeft: 1.6, includeFontPadding: false, marginTop: 1, opacity: 0.8 },
  sealNumberUnderDay: { fontSize: 18, marginTop: -2, lineHeight: 20 },
  // Tomorrow's stop at rest: a terracotta ring drawn over the paper's edge.

  // Specials
  diamondBox: { width: SPECIAL_H, height: SPECIAL_H + LIP },
  diamond: {
    position: 'absolute',
    top: (SPECIAL_H - SPECIAL) / 2,
    left: (SPECIAL_H - SPECIAL) / 2,
    width: SPECIAL,
    height: SPECIAL,
    borderRadius: SPECIAL_R,
    transform: [{ rotate: '45deg' }],
  },
  diamondClip: { ...StyleSheet.absoluteFillObject, borderRadius: SPECIAL_R, overflow: 'hidden' },
  diamondRim: { ...StyleSheet.absoluteFillObject, borderRadius: SPECIAL_R },
  // The glyph sits upright over the face (a square the size of the turned box).
  diamondGlyph: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SPECIAL_H,
    height: SPECIAL_H,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  quizGlyph: { fontFamily: 'Newsreader_500Medium_Italic', fontSize: 20, includeFontPadding: false, marginTop: -1 },
  specialLabel: { position: 'absolute', justifyContent: 'center' },
  specialLabelText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    lineHeight: 19,
    includeFontPadding: false,
  },
  specialDetail: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 13.5,
    lineHeight: 18,
    letterSpacing: 0.1,
    includeFontPadding: false,
  },

  // Milestone
  // Thin outer rule round the token's 1.25pt rim: a thick-and-thin.
  milestoneRing: { width: MILESTONE, height: MILESTONE, borderRadius: MILESTONE / 2, borderWidth: StyleSheet.hairlineWidth },
  milestoneLetter: { fontFamily: 'Newsreader_300Light_Italic', fontSize: 32, includeFontPadding: false, marginTop: -2 },
  // Set in the eyebrow type (see the style it's paired with).
  milestoneTitle: { position: 'absolute', left: 16, right: 16 },

  // Today's card
  // Shadow radius and offset come from the palette.
  // Today's card: a stop card that stays open, a size up, lifted a little more.
  todayCard: {
    position: 'absolute',
    borderRadius: 18,
    shadowOpacity: 0.1,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  // Today's round key: bigger than a road stop, lit in the accent, inside a
  // fine gilt halo.
  dayKeyWrap: { alignSelf: 'center', marginTop: 18, marginBottom: 2 },
  dayKeyHalo: {
    width: DAY_KEY + 18,
    height: DAY_KEY + 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 4,
  },
  dayKeyHaloRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: (DAY_KEY + 18) / 2,
    borderWidth: 1,
    opacity: 0.4,
  },
  dayKeyEdge: {
    width: DAY_KEY,
    height: DAY_KEY + 4,
    borderRadius: DAY_KEY / 2,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 3,
  },
  dayKey: {
    width: DAY_KEY,
    height: DAY_KEY,
    borderRadius: DAY_KEY / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dayKeyRing: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderRadius: (DAY_KEY - 10) / 2,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  dayKeyNumber: { fontFamily: 'Newsreader_500Medium', fontSize: 30, includeFontPadding: false, marginTop: -2 },
  dayKeyNumberLong: { fontSize: 22, letterSpacing: -0.4 },
  dayKeyDay: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 2.2, marginLeft: 2.2, includeFontPadding: false, marginTop: 2, opacity: 0.85 },
  dayKeyNumberUnderDay: { fontSize: 28, marginTop: -3, lineHeight: 30 },
  todayTitle: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.2,
    textAlign: 'center',
    marginTop: 8,
    alignSelf: 'stretch',
  },
  // Day 1's quiet "No time now? Remind me tonight", under the key.
  readLater: { minHeight: 28, justifyContent: 'center', marginTop: 8, alignSelf: 'stretch', alignItems: 'center' },
  readLaterText: { fontFamily: 'Newsreader_400Regular', fontSize: 14.5, lineHeight: 19, includeFontPadding: false, textAlign: 'center' },
  actionLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 32 },
  actionLinkText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, lineHeight: 19, letterSpacing: 0.2, includeFontPadding: false },
  actionLinkArrow: { fontFamily: 'Newsreader_400Regular', fontSize: 15, lineHeight: 19, includeFontPadding: false },
  // Spans from 1pt above the card's bottom edge (to cover the edge's hairline)
  // down past the pointer's tip, POINTER_HANG (≈ 15.6) below the edge.
  cardPointerClip: { position: 'absolute', bottom: -(POINTER_HANG + 1), width: POINTER_BOX, height: POINTER_HANG + 2, overflow: 'hidden' },
  // Centred on the card's bottom edge (1pt down from the clip's top).
  cardPointer: {
    position: 'absolute',
    top: 1 - POINTER / 2,
    left: (POINTER_BOX - POINTER) / 2,
    width: POINTER,
    height: POINTER,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: '45deg' }],
  },

  // A stop's small card (the Today card's paper, without the inner frame)
  segmentRaised: { zIndex: 10 },
  popCard: {
    position: 'absolute',
    borderRadius: 18,
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 3 },
    elevation: 12,
  },
  popClip: {
    borderRadius: 18,
    overflow: 'hidden',
    paddingTop: 22,
    paddingHorizontal: 22,
    paddingBottom: 20,
    alignItems: 'center',
  },
  popEdge: { ...StyleSheet.absoluteFillObject, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  popHighlight: { position: 'absolute', top: 0, left: 18, right: 18, height: 1 },
  popEyebrow: { alignSelf: 'stretch', lineHeight: 16 },
  popTitle: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 20,
    lineHeight: 25,
    textAlign: 'center',
    marginTop: 8,
    alignSelf: 'stretch',
  },
  // The title's words, laid out hidden on one line to measure them.
  popMeasure: { position: 'absolute', top: 0, left: 0, width: 1000, flexDirection: 'row', alignItems: 'flex-start', opacity: 0 },
  popTitleWord: { fontFamily: 'Newsreader_300Light', fontSize: 20, lineHeight: 25 },
  popTeaser: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 14.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    alignSelf: 'stretch',
  },
  // 14 above and 3 below the action's line (its 32pt row overhangs 6.5 each
  // way), so its baseline sits ~25 from the card's foot, as the eyebrow sits
  // from its head.
  popLink: { marginTop: 14 - 6.5, marginBottom: 3 - 6.5 },
  // A title page's lines, wrapped to clear away while a stop card covers them.
  plateFade: { alignSelf: 'stretch', alignItems: 'center' },
  // A diamond's selected ring: its lozenge, 6pt larger all round.
  popMeta: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 14.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 10,
    alignSelf: 'stretch',
  },
  // The pointer when the card opens below its stop: the same turned square,
  // centred on the card's top edge, its top-left corner pointing up.
  popPointerUpClip: { position: 'absolute', top: -(POINTER_HANG + 1), width: POINTER_BOX, height: POINTER_HANG + 2, overflow: 'hidden' },
  popPointerUp: {
    position: 'absolute',
    top: POINTER_HANG + 1 - POINTER / 2,
    left: (POINTER_BOX - POINTER) / 2,
    width: POINTER,
    height: POINTER,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderTopWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: '45deg' }],
  },

  // Back to today: a small glass pill over a scrim at the bottom
  bottomScrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  jumpZone: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  jumpLift: {
    borderRadius: 19,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  jump: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    overflow: 'hidden',
  },
  jumpEdge: { ...StyleSheet.absoluteFillObject, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth },
  jumpText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, includeFontPadding: false },

  roadEnd: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    textAlign: 'center',
    marginTop: 26,
  },
});
