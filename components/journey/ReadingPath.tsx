import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Defs, G, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollOffset,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useJourney } from '@/lib/useJourney';
import { NativeTabBar } from '@/modules/liquid-glass';
import WrapText from '@/components/WrapText';
import { Colors } from '@/constants/Colors';
import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import { track } from '@/lib/analytics';
import { claimNavigation } from '@/lib/navigationGuard';
import {
  buildReadingPath,
  type PathNode,
  type PathSectionView,
  type ReadingPathView,
} from '@/lib/journey/readingPath';

// ─────────────────────────────────────────────────────────────────────────────
// The reading path: one road through whole books, a stop for every chapter.
// Three materials for three states: the road ahead is ivory paper tokens with
// a fine gilt rim on a hairline road (raised just off the page), each chapter
// read is struck in bronze, and today's stop is the lamp, a lit terracotta
// seal in a pool of light (Psalm 119:105) on the centre axis, under the one
// high surface on the screen, today's card. No text sits beside the road:
// chapter numbers live in the seals, and the few labels that remain sit under
// their marker with the road breaking around them. Books open with a title page printed on the paper,
// parts are station signs on the road, quiz and detour stops are lozenges,
// and every book ends in a medallion. Signs never dim; only the stops and the
// road carry state.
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
  cardFrame: string;
  cardSheen: string;
  cardSheenClear: string;
  cardHighlight: string;
  cardShadowOpacity: number;
  cardShadowRadius: number;
  cardShadowY: number;
  /** The lamp's warmth on the card's lower edge (it lights the card from below). */
  cardFoot: string;
  cardFootClear: string;
  /** The card's bottom colour once the foot has warmed it; the pointer matches. */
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
  /** A domed light across each struck seal, from the upper left. */
  sealSheen: string;
  sealSheenClear: string;
  lockEdge: string;
  lockedInk: string;
  /** The road ahead's stops are raised ivory paper, lit from the top. */
  openFill: readonly [string, string];
  openShadowOpacity: number;
  roadAhead: string;
  lampGrad: readonly [string, string, string];
  lampSheen: string;
  lampSheenClear: string;
  lampHalo: string;
  lampInk: string;
  lampShadow: string;
  lampShadowOpacity: number;
  lampShadowRadius: number;
  lampShadowY: number;
  glow: readonly [GlowStop, GlowStop, GlowStop, GlowStop];
  /** The lamp's pool never breathes below this opacity. */
  glowMin: number;
  cta: string;
  ctaPressed: string;
  onCta: string;
  accent: string;
  shadow: string;
  glassTint: 'light' | 'dark';
  glassWash: string;
  glassEdge: string;
  statusBar: 'light' | 'dark';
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
    cardFrame: 'rgba(168, 133, 74, 0.50)',
    cardSheen: 'rgba(255, 255, 255, 0.6)',
    cardSheenClear: 'rgba(255, 255, 255, 0)',
    cardHighlight: 'rgba(255, 255, 255, 0.9)',
    cardShadowOpacity: 0.12,
    cardShadowRadius: 30,
    cardShadowY: 8,
    cardFoot: 'rgba(255, 214, 170, 0.20)',
    cardFootClear: 'rgba(255, 214, 170, 0)',
    cardBase: '#FBEDD9',
    plate: ['#FFFDF8', '#FCF6EC', '#FAF3E5'],
    ink: '#2A1B10',
    ink2: '#5A4632',
    ink3: '#8A7156',
    gilt: Colors.light.journeyGilt,
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    pill: 'rgba(168, 102, 42, 0.07)',
    giltLineFaint: 'rgba(168, 102, 42, 0.16)',
    doneGrad: ['#D2A465', '#B77F41', '#9C652A'],
    doneInk: '#FFF7EE',
    doneRing: 'rgba(255, 247, 238, 0.42)',
    sealSheen: 'rgba(255, 246, 232, 0.34)',
    sealSheenClear: 'rgba(255, 246, 232, 0)',
    lockEdge: 'rgba(158, 98, 42, 0.62)',
    lockedInk: '#6B533B',
    openFill: ['#FFFDF8', '#F9F0E1'],
    openShadowOpacity: 0.10,
    roadAhead: 'rgba(158, 98, 42, 0.45)',
    lampGrad: ['#D98B56', '#C2703F', '#A85A30'],
    lampSheen: 'rgba(255, 236, 214, 0.20)',
    lampSheenClear: 'rgba(255, 236, 214, 0)',
    lampHalo: 'rgba(180, 108, 56, 0.30)',
    lampInk: '#FFF7EE',
    lampShadow: '#C8662F',
    lampShadowOpacity: 0.42,
    lampShadowRadius: 22,
    lampShadowY: 10,
    glow: [
      { color: '#FFFCF5', opacity: 1 },
      { color: '#FFF4E0', opacity: 1 },
      { color: '#FDE8C8', opacity: 0.6 },
      { color: '#FDE8C8', opacity: 0 },
    ],
    glowMin: 0.85,
    cta: '#BC7148',
    ctaPressed: '#A86138',
    onCta: '#FCF6EC',
    accent: '#B5622E',
    shadow: '#7A4E22',
    glassTint: 'light',
    glassWash: 'rgba(255, 252, 246, 0.72)',
    glassEdge: 'rgba(122, 78, 34, 0.16)',
    statusBar: 'dark',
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
    cardFrame: 'rgba(224, 186, 128, 0.45)',
    cardSheen: 'rgba(255, 255, 255, 0.06)',
    cardSheenClear: 'rgba(255, 255, 255, 0)',
    cardHighlight: 'rgba(255, 255, 255, 0.07)',
    cardShadowOpacity: 0.5,
    cardShadowRadius: 28,
    cardShadowY: 16,
    cardFoot: 'rgba(242, 166, 94, 0.07)',
    cardFootClear: 'rgba(242, 166, 94, 0)',
    cardBase: '#2E2720',
    plate: ['#2A2825', '#242220', '#1F1D1B'],
    ink: '#F7F2E8',
    ink2: '#E4DDD0',
    ink3: '#C2BAAA',
    gilt: Colors.dark.journeyGilt,
    giltSoft: 'rgba(224, 178, 110, 0.42)',
    pill: 'rgba(242, 235, 221, 0.06)',
    giltLineFaint: 'rgba(224, 178, 110, 0.14)',
    doneGrad: ['#CBA36C', '#AE8650', '#93703F'],
    doneInk: '#1D1206',
    doneRing: 'rgba(255, 247, 238, 0.4)',
    sealSheen: 'rgba(255, 246, 232, 0.22)',
    sealSheenClear: 'rgba(255, 246, 232, 0)',
    lockEdge: 'rgba(232, 191, 130, 0.32)',
    lockedInk: '#A39A8C',
    openFill: ['#23201C', '#1A1816'],
    openShadowOpacity: 0.40,
    roadAhead: 'rgba(232, 191, 130, 0.26)',
    lampGrad: ['#ECA86F', '#D98D55', '#C7773F'],
    lampSheen: 'rgba(255, 236, 214, 0.26)',
    lampSheenClear: 'rgba(255, 236, 214, 0)',
    lampHalo: 'rgba(232, 160, 100, 0.30)',
    lampInk: '#1D1206',
    lampShadow: '#E08A4A',
    lampShadowOpacity: 0.32,
    lampShadowRadius: 24,
    lampShadowY: 4,
    glow: [
      { color: '#F2A65E', opacity: 0.16 },
      { color: '#F2A65E', opacity: 0.07 },
      { color: '#F2A65E', opacity: 0.02 },
      { color: '#F2A65E', opacity: 0 },
    ],
    glowMin: 0.75,
    cta: '#EFE4D2',
    ctaPressed: '#E0D2B9',
    onCta: '#2A1B10',
    accent: '#E0A672',
    shadow: '#000000',
    glassTint: 'dark',
    glassWash: 'rgba(37, 35, 33, 0.72)',
    glassEdge: 'rgba(255, 236, 210, 0.16)',
    statusBar: 'light',
  },
};

const GLOW_OFFSETS = [0, 0.3, 0.62, 1] as const;

// ── Road geometry ────────────────────────────────────────────────────────────
const DOT = 50;
const CURRENT = 80;
const HALO = 100; // the static ring around the lamp; the road stops at it
const SPECIAL = 38; // the lozenge's side; it stands ~54 tall when turned
const SPECIAL_H = 54;
const PART_H = 28; // one line of caps; the road breaks ±20pt around it
const MILESTONE = 88;
const MILESTONE_INSET = 5;
const LABEL_H = 26; // room under a diamond or milestone for its one line
const GAP = 30; // clear space between neighbouring stops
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
const CARD_AIR_ABOVE = 28; // between today's card and the stop before it
const CARD_AIR_BELOW = 36; // the card's pointer + clean air down to the lamp
const CALLOUT_GUESS = 230; // today's card height until it is measured
const GLOW_R = 200;
const TODAY_AT = 0.58; // where today's lamp sits in the viewport, top to bottom
const TOP_FIT = 0.8; // a lamp this high on the opening screen opens at the top
const POINTER = 16; // today's card pointer, a turned square centred on its edge
const POINTER_BOX = 24; // the clip it hangs in (its turned width is ~22.6)
const MILESTONE_GLOW_R = 120;

type Placed = { node: PathNode; x: number; y: number; h: number };
type SegmentLayout = {
  placed: Placed[];
  height: number;
  /** How many bends this book's road made (to alternate the next book's). */
  bends: number;
};

function nodeHeight(node: PathNode): number {
  switch (node.kind) {
    case 'chapter': return node.state === 'current' ? CURRENT : DOT;
    case 'quiz':
    case 'detour': return SPECIAL_H;
    case 'part': return PART_H;
    case 'milestone': return MILESTONE;
  }
}

// Diamonds and milestones carry a line of text under them.
function hasLabel(node: PathNode): boolean {
  return node.kind === 'quiz' || node.kind === 'detour' || node.kind === 'milestone';
}

function layoutSection(
  view: PathSectionView,
  width: number,
  calloutH: number,
  startDir: 1 | -1,
): SegmentLayout {
  const center = width / 2;
  const amp = Math.min(80, width * 0.2);
  const placed: Placed[] = [];
  let y = 0;
  view.nodes.forEach((node, i) => {
    const h = nodeHeight(node);
    if (i === 0) {
      y = SEGMENT_TOP + h / 2;
    } else {
      const prev = placed[i - 1];
      y += prev.h / 2 + (hasLabel(prev.node) ? LABEL_H : 0) + GAP + h / 2;
    }
    if (node.kind === 'chapter' && node.state === 'current') {
      y += calloutH + CARD_AIR_ABOVE + CARD_AIR_BELOW - GAP;
    }
    placed.push({ node, x: center, y, h });
  });

  // Each stretch of road between two fixed points — a book's title page, a
  // part sign, today's lamp, the milestone — is one smooth bend: its first
  // and last stops sit on the centre line, the stops between swing out along
  // half a sine. Short stretches bend less, so no leg is ever steep. Bends
  // alternate sides down the whole road (startDir carries across books).
  const isStop = (n: PathNode) => n.kind === 'chapter' || n.kind === 'quiz' || n.kind === 'detour';
  const stretches: number[][] = [];
  let run: number[] = [];
  view.nodes.forEach((node, i) => {
    if (!isStop(node)) {
      if (run.length) stretches.push(run);
      run = [];
      return;
    }
    run.push(i);
    if (node.kind === 'chapter' && node.state === 'current') {
      stretches.push(run);
      run = [i];
    }
  });
  if (run.length) stretches.push(run);
  let dir: number = startDir;
  let bends = 0;
  for (const stretch of stretches) {
    const n = stretch.length - 1;
    if (n <= 0) continue;
    const bend = amp * Math.min(1, n / 4);
    stretch.forEach((idx, k) => {
      placed[idx].x = center + dir * bend * Math.sin((Math.PI * k) / n);
    });
    dir = -dir;
    bends++;
  }
  const last = placed[placed.length - 1];
  return { placed, height: last.y + last.h / 2 + LABEL_H + SEGMENT_BOTTOM, bends };
}

function isReached(node: PathNode): boolean {
  switch (node.kind) {
    case 'part': return node.reached;
    case 'chapter': return node.state !== 'locked';
    default: return node.state === 'done';
  }
}

// A smooth road through the stops: each leg is a cubic that leaves one stop
// heading straight down and arrives at the next heading straight down.
function roadPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const mid = (b.y - a.y) / 2;
    d += ` C ${a.x} ${a.y + mid}, ${b.x} ${b.y - mid}, ${b.x} ${b.y}`;
  }
  return d;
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
  const { active, history, startStarter, loading, discardActive } = useJourney();

  const asHome = home != null;
  const tabClear = asHome ? TAB_CLEAR : 0;

  // Today's card is measured, not guessed: the road leaves exactly its height
  // (plus air) above the lamp. Null until the card has laid out once.
  const [calloutH, setCalloutH] = useState<number | null>(null);
  const onCalloutHeight = useCallback((h: number) => {
    setCalloutH(prev => (prev == null || Math.abs(prev - h) > 1 ? h : prev));
  }, []);
  const calloutRoom = calloutH ?? CALLOUT_GUESS;

  const quiet = asHome && home?.header != null;
  const road: ReadingPathView = useMemo(
    () => buildReadingPath(active, history, undefined, { quiet }),
    [active, history, quiet],
  );
  // Each run of road (a book's opening stretch, or one later part) bulges the
  // other way from the run before it, across book boundaries too. A book's
  // first stretch has no sign (its title page names it), so it is the 1.
  const layouts = useMemo(() => {
    let bends = 0;
    return road.sections.map(s => {
      const layout = layoutSection(s, width, calloutRoom, bends % 2 === 0 ? 1 : -1);
      bends += layout.bends;
      return layout;
    });
  }, [road, width, calloutRoom]);

  // ── Scroll tracking: which book/part is under the top bar, whether today's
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
  const topBarH = insets.top + 58;

  const currentSectionIndex = road.sections.findIndex(s => s.nodes.some(n => n.key === road.currentKey));
  const currentPlaced = currentSectionIndex >= 0
    ? layouts[currentSectionIndex].placed.find(pl => pl.node.key === road.currentKey) ?? null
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
  // When today's lamp already sits within the top 80% of the opening screen
  // (Days 1–2), stay at the top: the reader sees the book's title page and
  // today together. Later days scroll so the lamp sits at TODAY_AT.
  const todayOffset = (absY: number) =>
    absY <= viewportH * TOP_FIT ? 0 : Math.max(0, absY - viewportH * TODAY_AT);
  if (
    !didInitialScroll.current &&
    !loading &&
    currentAbsY != null &&
    calloutH != null &&
    measured >= road.sections.length
  ) {
    didInitialScroll.current = true;
    lastCentredKey.current = road.currentKey;
    const target = todayOffset(currentAbsY);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: target, animated: false }));
  }

  // As a tab the screen stays mounted: coming back from a sealed day, move to
  // the new today. Refs keep the focus callback reading current values.
  const centreRef = useRef<() => void>(() => {});
  centreRef.current = () => {
    if (!didInitialScroll.current || currentAbsY == null || road.currentKey === lastCentredKey.current) return;
    lastCentredKey.current = road.currentKey;
    scrollRef.current?.scrollTo({ y: todayOffset(currentAbsY), animated: true });
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(asHome, true);
      const t = setTimeout(() => centreRef.current(), 250);
      return () => clearTimeout(t);
    }, [asHome]),
  );

  // Tell Home (the sign-in hand-off veil) once the road is laid out and, when
  // there is a today, settled on it — two painted frames later.
  const readySent = useRef(false);
  const onReady = home?.onReady;
  const settled = !loading && measured >= road.sections.length && (road.currentKey == null || didInitialScroll.current);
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
    // Only re-render when the top bar's label or the jump button would change.
    setScrollY(prev => (Math.abs(prev - y) > 24 ? y : prev));
  };
  // At rest, take the exact offset so the top bar's label isn't left up to
  // 24pt stale (it would name a sign that's still on screen).
  const onScrollRest = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrollY(e.nativeEvent.contentOffset.y);
  };

  const jumpDir: 'up' | 'down' | null = currentAbsY == null
    ? null
    : currentAbsY < scrollY + topBarH
      ? 'up'
      : currentAbsY > scrollY + viewportH - 90 - tabClear
        ? 'down'
        : null;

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

  // ── The ⋯ menu: browse the short plans, or leave the journey.
  const activeOnRoad = road.sections.find(s => s.isActive) ?? null;
  function confirmLeave() {
    if (!activeOnRoad) return;
    Alert.alert(
      'Leave the journey?',
      `Your progress in ${activeOnRoad.section.bookName} will be lost.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            discardActive();
          },
        },
      ],
    );
  }
  function openMore() {
    Haptics.selectionAsync();
    if (overviewOpen) setOverview(false);
    const browse = () => router.push('/journey/new');
    if (Platform.OS === 'ios') {
      const options = activeOnRoad ? ['Short plans', 'Leave this journey', 'Cancel'] : ['Short plans', 'Cancel'];
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex: options.length - 1,
          destructiveButtonIndex: activeOnRoad ? 1 : undefined,
        },
        index => {
          if (index === 0) browse();
          else if (activeOnRoad && index === 1) confirmLeave();
        },
      );
      return;
    }
    Alert.alert('Your journey', undefined, [
      { text: 'Short plans', onPress: browse },
      ...(activeOnRoad ? [{ text: 'Leave this journey', style: 'destructive' as const, onPress: confirmLeave }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  // ── Stops
  function openDay(dayIndex: number) {
    if (!claimNavigation()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/journey/${dayIndex}`);
  }

  function begin(section: PathSectionView) {
    const key = section.section.starterKey;
    if (!key) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const proceed = async () => {
      try {
        await startStarter(key);
        const starter = STARTER_JOURNEYS.find(s => s.key === key);
        track('journey_started', { starter_key: key, day_count: starter?.days.length ?? 0 });
        router.push('/journey/0');
      } catch {
        Alert.alert('Could not start that journey', 'Please try again.');
      }
    };
    if (!active) {
      proceed();
      return;
    }
    Alert.alert(
      `Start ${section.section.title}?`,
      `This replaces "${active.title}." Your progress on it will be lost.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start', onPress: proceed },
      ],
    );
  }

  function pressStop(section: PathSectionView, node: PathNode) {
    if (node.kind === 'chapter' && node.dayIndex != null) {
      if (section.isActive) {
        openDay(node.dayIndex);
        return;
      }
      if (node.state === 'current') {
        begin(section);
        return;
      }
    }
    Haptics.selectionAsync();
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
        onScrollEndDrag={onScrollRest}
        onMomentumScrollEnd={onScrollRest}
        scrollEventThrottle={32}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: roadTop, paddingBottom: insets.bottom + 120 + tabClear }}
      >
        <Animated.View entering={FadeIn.duration(320)}>
          {home?.header ? <View style={styles.homeHeader}>{home.header}</View> : null}
          {/* Plates and segments are direct children so every onLayout y is
              measured from the same origin (the top of the road). */}
          {road.sections.flatMap((s, i) => [
            <View key={`${s.section.key}:plate`} onLayout={onHeaderLayout(s.section.key)}>
              <BookPlate view={s} p={p} first={i === 0} />
            </View>,
            <View key={`${s.section.key}:road`} onLayout={onSegmentLayout(s.section.key)}>
              <Segment
                view={s}
                layout={layouts[i]}
                width={width}
                p={p}
                road={road}
                tailExtra={i < road.sections.length - 1 ? PLATE_ROAD_END : 0}
                onPressStop={node => pressStop(s, node)}
                onBegin={() => begin(s)}
                onOpenDay={openDay}
                onCalloutHeight={onCalloutHeight}
              />
            </View>,
          ])}
          <Text style={[styles.roadEnd, { color: p.ink3 }]}>More of the road is being written.</Text>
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
          <LinearGradient colors={[p.bgEndClear, p.bgEnd]} locations={[0, 0.48]} style={StyleSheet.absoluteFill} />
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
        {/* …then a short fade the road dissolves into. */}
        <LinearGradient
          colors={[p.barFade, p.barFadeClear]}
          style={[styles.barFade, { top: topBarH }]}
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
          {`${chaptersRead} of ${chaptersTotal} chapters read`}
        </Text>
        <View style={styles.overviewList}>
          {road.sections.map((s, i) => {
            const lit = s.state !== 'upcoming';
            const count = s.state === 'done'
              ? 'Finished'
              : s.state === 'current'
                ? `${s.chaptersDone} of ${s.chapterCount}`
                : `${s.chapterCount} chapters`;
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
              <Text style={[styles.overviewLinkText, { color: p.gilt }]}>Short plans</Text>
            </Pressable>
            {activeOnRoad ? (
              <Pressable
                onPress={() => { setOverview(false); confirmLeave(); }}
                hitSlop={8}
                style={({ pressed }) => [styles.overviewLink, { opacity: pressed ? 0.5 : 1 }]}
              >
                <Text style={[styles.overviewLinkText, { color: p.ink3 }]}>Leave this journey</Text>
              </Pressable>
            ) : null}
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
function BookPlate({ view, p, first }: { view: PathSectionView; p: Pal; first: boolean }) {
  const { section, state } = view;
  const reached = state === 'done' || state === 'current';
  return (
    <View style={styles.plateZone}>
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
      <WrapText text={section.subtitle} style={[styles.plateSubtitle, { color: p.ink2 }]} maxLines={2} />
    </View>
  );
}

// ── One book's stretch of road ──────────────────────────────────────────────
function Segment({
  view,
  layout,
  width,
  p,
  road,
  tailExtra,
  onPressStop,
  onBegin,
  onOpenDay,
  onCalloutHeight,
}: {
  view: PathSectionView;
  layout: SegmentLayout;
  width: number;
  p: Pal;
  road: ReadingPathView;
  /** How far the road runs on past the segment, down to the next title page's lozenge. */
  tailExtra: number;
  onPressStop: (node: PathNode) => void;
  onBegin: () => void;
  onOpenDay: (dayIndex: number) => void;
  onCalloutHeight: (h: number) => void;
}) {
  const { placed, height } = layout;
  const center = width / 2;
  // The title pages have no box, so the tail runs on into the next one and
  // ends exactly on its ornament's lozenge.
  const svgH = height + tailExtra;

  // The road: gilt through the last stop reached, a fine gilt hairline after
  // it. It starts at the title page above, ends at the milestone, and below the
  // milestone's label a tail carries on into the next book's plate.
  const points = [{ x: center, y: 0 }, ...placed.map(pl => ({ x: pl.x, y: pl.y }))];
  let lastLit = -1;
  placed.forEach((pl, i) => { if (isReached(pl.node)) lastLit = i; });
  const end = placed[placed.length - 1];
  const milestoneDone = end.node.kind === 'milestone' && isReached(end.node);
  const litEnd = lastLit < 0 ? 0 : lastLit + 1;
  const litPath = roadPath(points.slice(0, litEnd + 1));
  const aheadPath = roadPath(points.slice(litEnd));
  // Clear of the milestone's label (it sits 12 under the medallion).
  const tailTop = end.y + end.h / 2 + LABEL_H + 8;
  const tailPath = tailTop < svgH ? `M ${center} ${tailTop} L ${center} ${svgH}` : '';

  const current = placed.find(pl => pl.node.kind === 'chapter' && pl.node.state === 'current') ?? null;
  const milestone = placed.find(pl => pl.node.kind === 'milestone' && pl.node.state === 'done') ?? null;

  // The road breaks wherever text sits on it: through each part heading,
  // under each diamond's label, and in the clean air between today's card
  // and the lamp.
  const gaps: { x: number; y: number; w: number; h: number }[] = [];
  placed.forEach((pl, i) => {
    if (pl.node.kind === 'part') {
      gaps.push({ x: center - 20, y: pl.y - PART_H / 2 - 6, w: 40, h: PART_H + 12 });
    } else if (pl.node.kind === 'quiz' || pl.node.kind === 'detour') {
      // From the diamond's centre: its rounded tip sits above SPECIAL_H / 2,
      // and its hole (or its opaque fill, once done) covers the road inside.
      // The label sits 6 under the tip; the road comes back ~8 below it. A
      // stop that closes a part sits on the centre line (see layoutSection),
      // so the short run between its label and the next sign lines up with
      // the road below the sign and reads as one road.
      gaps.push({ x: pl.x - 24, y: pl.y, w: 48, h: SPECIAL_H / 2 + 6 + LABEL_H });
    }
  });
  if (current) {
    gaps.push({ x: current.x - 20, y: current.y - CURRENT / 2 - CARD_AIR_BELOW, w: 40, h: CARD_AIR_BELOW });
  }
  // The road stops at the rims of open (unread) stops instead of running
  // under their paper (so no line shows through a token's edge or shadow),
  // and at the lamp it stops at the halo. (Bronze seals cover it themselves.)
  const holes = placed.filter(pl =>
    pl.node.kind === 'milestone' ||
    ((pl.node.kind === 'chapter' || pl.node.kind === 'quiz' || pl.node.kind === 'detour') && pl.node.state === 'locked'),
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
      {current && <LampGlow x={current.x} y={current.y} p={p} id={`lamp-glow-${view.section.key}`} />}

      <Svg width={width} height={svgH} style={styles.roadSvg} pointerEvents="none">
        <Defs>
          <Mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={svgH}>
            <Rect x={0} y={0} width={width} height={svgH} fill="#FFFFFF" />
            {gaps.map((g, i) => (
              <Rect key={`gap-${i}`} x={g.x} y={g.y} width={g.w} height={g.h} fill="#000000" />
            ))}
            {holes.map(pl =>
              pl.node.kind === 'quiz' || pl.node.kind === 'detour' ? (
                <Rect
                  key={pl.node.key}
                  x={pl.x - SPECIAL / 2}
                  y={pl.y - SPECIAL / 2}
                  width={SPECIAL}
                  height={SPECIAL}
                  rx={4}
                  transform={`rotate(45 ${pl.x} ${pl.y})`}
                  fill="#000000"
                />
              ) : (
                <Circle key={pl.node.key} cx={pl.x} cy={pl.y} r={pl.h / 2} fill="#000000" />
              ),
            )}
            {current ? <Circle cx={current.x} cy={current.y} r={HALO / 2} fill="#000000" /> : null}
          </Mask>
        </Defs>
        <G mask={`url(#${maskId})`}>
          {aheadPath ? (
            <Path d={aheadPath} stroke={p.roadAhead} strokeWidth={1.5} strokeLinecap="round" fill="none" />
          ) : null}
          {litPath ? (
            <Path d={litPath} stroke={p.gilt} strokeWidth={2.5} strokeOpacity={0.85} strokeLinecap="round" fill="none" />
          ) : null}
          {tailPath ? (
            milestoneDone ? (
              <Path d={tailPath} stroke={p.gilt} strokeWidth={2.5} strokeOpacity={0.85} strokeLinecap="round" fill="none" />
            ) : (
              <Path d={tailPath} stroke={p.roadAhead} strokeWidth={1.5} strokeLinecap="round" fill="none" />
            )
          ) : null}
        </G>
      </Svg>

      {placed.map(pl => (
        <RoadStop key={pl.node.key} placed={pl} width={width} p={p} onPress={() => onPressStop(pl.node)} />
      ))}

      {current && current.node.kind === 'chapter' && (
        <Callout
          placed={current}
          node={current.node}
          view={view}
          width={width}
          segmentHeight={height}
          resting={road.restingUntilTomorrow && view.isActive}
          p={p}
          onBegin={onBegin}
          onOpenDay={onOpenDay}
          onHeight={onCalloutHeight}
        />
      )}
    </View>
  );
}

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

// ── A single stop: a seal, a diamond, a part heading or a milestone ────────
function RoadStop({
  placed,
  width,
  p,
  onPress,
}: {
  placed: Placed;
  width: number;
  p: Pal;
  onPress: () => void;
}) {
  const { node, x, y } = placed;

  // A station sign: one line of gilt caps, like a milestone's label. It never
  // dims; only the stops and the road carry state.
  if (node.kind === 'part') {
    return (
      <View style={[styles.partRow, { top: y - PART_H / 2, height: PART_H }]} pointerEvents="none">
        <Text style={[styles.eyebrow, { color: p.gilt, maxWidth: width - 64 }]} numberOfLines={1}>
          {node.title.toUpperCase()}
        </Text>
      </View>
    );
  }

  if (node.kind === 'milestone') {
    const done = node.state === 'done';
    return (
      <>
        <Pressable
          onPress={onPress}
          style={[styles.abs, { left: x - MILESTONE / 2, top: y - MILESTONE / 2, width: MILESTONE, height: MILESTONE }]}
        >
          <View
            style={[styles.milestoneRing, done ? { borderColor: p.gilt, opacity: 0.6 } : { borderColor: p.giltSoft }]}
          />
          <View
            style={[
              styles.milestoneSeal,
              done
                ? { shadowColor: p.shadow, shadowOpacity: 0.18 }
                : { backgroundColor: p.openFill[1], shadowColor: p.shadow, shadowOpacity: p.openShadowOpacity + 0.02 },
            ]}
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
          </View>
        </Pressable>
        <Text
          style={[styles.eyebrow, styles.milestoneTitle, { top: y + MILESTONE / 2 + 12, color: p.gilt }]}
          numberOfLines={1}
        >
          {node.title.toUpperCase()}
        </Text>
      </>
    );
  }

  if (node.kind === 'chapter') return <ChapterSeal node={node} x={x} y={y} p={p} onPress={onPress} />;

  // Quiz and detour: a diamond with one centred line under it.
  const labelW = Math.min(240, width - 32);
  const labelLeft = Math.min(Math.max(x - labelW / 2, 16), width - 16 - labelW);
  return (
    <>
      <SpecialDiamond node={node} x={x} y={y} p={p} onPress={onPress} />
      <View
        style={[styles.specialLabel, { top: y + SPECIAL_H / 2 + 6, left: labelLeft, width: labelW }]}
        pointerEvents="none"
      >
        <Text style={[styles.specialLabelText, { color: p.ink2 }]} numberOfLines={1}>
          {node.label}
          {node.kind === 'quiz' ? (
            <Text style={[styles.specialDetail, { color: p.ink3 }]}>{`  ·  ${node.detail}`}</Text>
          ) : null}
        </Text>
      </View>
    </>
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
  if (node.state === 'current') return <LampSeal chapter={node.chapter} x={x} y={y} p={p} onPress={onPress} />;
  const done = node.state === 'done';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.abs,
        styles.seal,
        { left: x - DOT / 2, top: y - DOT / 2, width: DOT, height: DOT, transform: [{ scale: pressed ? 0.94 : 1 }] },
        done
          ? { shadowColor: p.shadow, shadowOpacity: 0.18 }
          : {
              backgroundColor: p.openFill[1],
              shadowColor: p.shadow,
              shadowOpacity: p.openShadowOpacity,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 2 },
            },
      ]}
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
      <Text
        style={[
          styles.sealNumber,
          done ? { fontFamily: 'Newsreader_500Medium', color: p.doneInk } : { fontFamily: 'Newsreader_400Regular', color: p.lockedInk },
        ]}
      >
        {node.chapter}
      </Text>
    </Pressable>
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

// Today's stop: the lamp, a larger terracotta seal lit from the upper left,
// with a warm bloom under it and one still halo ring around it. No inner
// ring: the lamp is a light, not a coin.
function LampSeal({ chapter, x, y, p, onPress }: { chapter: number; x: number; y: number; p: Pal; onPress: () => void }) {
  return (
    <>
      <View
        pointerEvents="none"
        style={[styles.abs, styles.lampHalo, { left: x - HALO / 2, top: y - HALO / 2, borderColor: p.lampHalo }]}
      />
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.abs,
          styles.seal,
          styles.lampLift,
          {
            left: x - CURRENT / 2,
            top: y - CURRENT / 2,
            width: CURRENT,
            height: CURRENT,
            shadowColor: p.lampShadow,
            shadowOpacity: p.lampShadowOpacity,
            shadowRadius: p.lampShadowRadius,
            shadowOffset: { width: 0, height: p.lampShadowY },
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
        ]}
      >
        <View style={styles.sealClip}>
          <LinearGradient
            colors={p.lampGrad}
            locations={[0, 0.5, 1]}
            start={{ x: 0.25, y: 0 }}
            end={{ x: 0.75, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <SealSheen color={p.lampSheen} clear={p.lampSheenClear} />
        </View>
        <Text style={[styles.lampNumber, { color: p.lampInk }]}>{chapter}</Text>
      </Pressable>
    </>
  );
}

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
  const ink = done ? p.doneInk : p.gilt;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={[styles.abs, styles.diamondBox, { left: x - SPECIAL_H / 2, top: y - SPECIAL_H / 2 }]}
    >
      {done ? (
        <View style={[styles.diamond, styles.diamondDone, { shadowColor: p.shadow }]}>
          <View style={styles.diamondClip}>
            <LinearGradient colors={p.doneGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
        </View>
      ) : (
        // The printer's lozenge, enlarged: raised paper under a gilt outline.
        // The turned square's local diagonal runs screen top to bottom, so
        // the light falls from the top like the seals'.
        <>
          <View
            style={[
              styles.diamond,
              {
                backgroundColor: p.openFill[1],
                shadowColor: p.shadow,
                shadowOpacity: p.openShadowOpacity,
                shadowRadius: 4,
                shadowOffset: { width: 1.4, height: 1.4 },
              },
            ]}
          >
            <View style={styles.diamondClip}>
              <LinearGradient colors={p.openFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            </View>
          </View>
          <View style={[styles.diamond, { borderColor: p.lockEdge, borderWidth: 1 }]} />
        </>
      )}
      {node.kind === 'quiz' ? (
        <Text style={[styles.quizGlyph, { color: ink }]}>?</Text>
      ) : (
        <Ionicons name="trail-sign-outline" size={16} color={ink} />
      )}
    </Pressable>
  );
}

// ── Today's card: the one high surface, a small Home hero centred above
// the lamp ───────────────────────────────────────────────────────────────────
function Callout({
  placed,
  node,
  view,
  width,
  segmentHeight,
  resting,
  p,
  onBegin,
  onOpenDay,
  onHeight,
}: {
  placed: Placed;
  node: Extract<PathNode, { kind: 'chapter' }>;
  view: PathSectionView;
  width: number;
  segmentHeight: number;
  resting: boolean;
  p: Pal;
  onBegin: () => void;
  onOpenDay: (dayIndex: number) => void;
  onHeight: (h: number) => void;
}) {
  // 326 keeps a 262pt measure inside the 32pt padding.
  const cardW = Math.min(326, width - 40);
  const left = (width - cardW) / 2;
  const bottom = segmentHeight - (placed.y - CURRENT / 2 - CARD_AIR_BELOW);
  const pointerLeft = Math.min(Math.max(placed.x - left - POINTER_BOX / 2, 24), cardW - 24 - POINTER_BOX);

  const written = node.dayIndex != null;
  const chapterCaps = node.label.toUpperCase();
  let eyebrow: string;
  let title: string;
  let sub: string | null = null;
  let action: { label: string; onPress: () => void; quiet?: boolean } | null = null;

  if (!written) {
    eyebrow = 'COMING SOON';
    title = node.label;
    sub = 'The guide for this chapter is still being written.';
  } else if (view.isActive && resting) {
    eyebrow = `TOMORROW · ${chapterCaps}`;
    title = node.theme ?? node.label;
    sub = node.hook;
    action = { label: 'READ AHEAD', onPress: () => onOpenDay(node.dayIndex!), quiet: true };
  } else if (view.isActive) {
    eyebrow = `TODAY · ${chapterCaps}`;
    title = node.theme ?? node.label;
    sub = node.hook;
    action = { label: view.chaptersDone > 0 ? 'Continue' : 'Begin', onPress: () => onOpenDay(node.dayIndex!) };
  } else {
    eyebrow = `START HERE · ${chapterCaps}`;
    title = node.theme ?? node.label;
    sub = node.hook;
    action = { label: 'Begin', onPress: onBegin };
  }

  return (
    <View
      onLayout={e => onHeight(e.nativeEvent.layout.height)}
      style={[
        styles.card,
        {
          left,
          width: cardW,
          bottom,
          backgroundColor: p.cardBase,
          shadowColor: p.shadow,
          shadowOpacity: p.cardShadowOpacity,
          shadowRadius: p.cardShadowRadius,
          shadowOffset: { width: 0, height: p.cardShadowY },
        },
      ]}
    >
      <View style={styles.cardClip}>
        <LinearGradient colors={p.plate} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={[p.cardSheen, p.cardSheenClear]} style={styles.cardSheen} pointerEvents="none" />
        <View style={[styles.cardHighlight, { backgroundColor: p.cardHighlight }]} pointerEvents="none" />
        {/* The lamp below lights the card's lower edge. */}
        <LinearGradient colors={[p.cardFootClear, p.cardFoot]} style={styles.cardFoot} pointerEvents="none" />
        <View style={[styles.cardFrame, { borderColor: p.cardFrame }]} pointerEvents="none" />
        <Text style={[styles.eyebrow, { color: p.gilt }]} numberOfLines={1}>{eyebrow}</Text>
        <WrapText text={title} style={[styles.cardTitle, { color: p.ink }]} maxLines={2} />
        {sub ? <WrapText text={sub} style={[styles.cardTeaser, { color: p.ink2 }]} maxLines={3} /> : null}
        {action ? (
          action.quiet ? (
            <Pressable
              onPress={action.onPress}
              hitSlop={12}
              style={({ pressed }) => [styles.cardLink, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={[styles.eyebrow, { color: p.accent }]}>
                {action.label}
                <Text style={styles.cardLinkArrow}>{' →'}</Text>
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={action.onPress}
              style={({ pressed }) => [
                styles.cta,
                { backgroundColor: pressed ? p.ctaPressed : p.cta, shadowColor: p.shadow },
              ]}
            >
              <Text style={[styles.ctaText, { color: p.onCta }]}>{action.label}</Text>
              <Text style={[styles.ctaArrow, { color: p.onCta }]}>→</Text>
            </Pressable>
          )
        ) : null}
      </View>
      {/* The edge is drawn over the content so the pointer, drawn after it,
          can cover the stretch of edge it sits on. The pointer is clipped to
          what hangs below the card, so it never cuts the inset frame. */}
      <View style={[styles.cardEdge, { borderColor: p.cardEdge }]} pointerEvents="none" />
      <View style={[styles.cardPointerClip, { left: pointerLeft }]} pointerEvents="none">
        <View style={[styles.cardPointer, { backgroundColor: p.cardBase, borderColor: p.cardEdge }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  abs: { position: 'absolute' },

  // The one eyebrow: top bar, plates, parts, today's card.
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
  barFade: { position: 'absolute', left: 0, right: 0, height: 32 },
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

  // Part headings: a station sign the road passes through
  partRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },

  // Seals
  seal: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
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
  openRim: { ...StyleSheet.absoluteFillObject, borderRadius: 999, borderWidth: 1 },
  sealNumber: { fontSize: 18, includeFontPadding: false, marginTop: -1 },
  lampLift: { elevation: 6 }, // the bloom itself comes from the palette
  lampHalo: { width: HALO, height: HALO, borderRadius: HALO / 2, borderWidth: 1 },
  lampNumber: { fontFamily: 'Newsreader_500Medium', fontSize: 31, includeFontPadding: false, marginTop: -2 },

  // Specials
  diamondBox: { width: SPECIAL_H, height: SPECIAL_H, alignItems: 'center', justifyContent: 'center' },
  diamond: {
    position: 'absolute',
    top: (SPECIAL_H - SPECIAL) / 2,
    left: (SPECIAL_H - SPECIAL) / 2,
    width: SPECIAL,
    height: SPECIAL,
    borderRadius: 4,
    transform: [{ rotate: '45deg' }],
  },
  diamondDone: {
    shadowOpacity: 0.18,
    shadowRadius: 6,
    // The square is turned 45°, and so is its shadow: this lands straight down.
    shadowOffset: { width: 2.1, height: 2.1 },
    elevation: 2,
  },
  diamondClip: { ...StyleSheet.absoluteFillObject, borderRadius: 4, overflow: 'hidden' },
  quizGlyph: { fontFamily: 'Newsreader_500Medium_Italic', fontSize: 19, includeFontPadding: false, marginTop: -1 },
  specialLabel: { position: 'absolute', alignItems: 'center' },
  specialLabelText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    textAlign: 'center',
    includeFontPadding: false,
  },
  specialDetail: { fontFamily: 'Newsreader_400Regular', fontSize: 15 },

  // Milestone
  // Thin outer rule, thicker inner rim (the open seal's 1pt): a thick-and-thin.
  milestoneRing: { ...StyleSheet.absoluteFillObject, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth },
  milestoneSeal: {
    position: 'absolute',
    top: MILESTONE_INSET,
    left: MILESTONE_INSET,
    right: MILESTONE_INSET,
    bottom: MILESTONE_INSET,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  milestoneLetter: { fontFamily: 'Newsreader_300Light_Italic', fontSize: 32, includeFontPadding: false, marginTop: -2 },
  // Set in the eyebrow type (see the style it's paired with).
  milestoneTitle: { position: 'absolute', left: 16, right: 16 },

  // Today's card
  // Shadow radius and offset come from the palette.
  card: { position: 'absolute', borderRadius: 22, elevation: 10 },
  cardClip: {
    borderRadius: 22,
    overflow: 'hidden',
    paddingTop: 32,
    paddingHorizontal: 32,
    paddingBottom: 30,
    alignItems: 'center',
  },
  cardSheen: { position: 'absolute', top: 0, left: 0, right: 0, height: '40%' },
  cardFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%' },
  // Inset with a margin, like a printed frame.
  cardFrame: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardEdge: { ...StyleSheet.absoluteFillObject, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth },
  cardHighlight: { position: 'absolute', top: 0, left: 22, right: 22, height: 1 },
  cardTitle: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 10,
    alignSelf: 'stretch',
  },
  cardTeaser: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15.5,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
    alignSelf: 'stretch',
  },
  // Home's CtaButton, a size down for the smaller card.
  // A compact pill, not a full-width slab: the lamp below stays the one
  // terracotta object the eye lands on, and the card reads as its label.
  cta: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 28,
    borderRadius: 22,
    marginTop: 22,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 2,
  },
  ctaText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, letterSpacing: 0.2, includeFontPadding: false },
  ctaArrow: { fontFamily: 'Newsreader_400Regular', fontSize: 15, includeFontPadding: false },
  cardLink: { marginTop: 18 },
  cardLinkArrow: { fontFamily: 'Newsreader_400Regular', fontSize: 12, letterSpacing: 0 },
  // Spans from 1pt above the card's bottom edge (to cover the edge's hairline)
  // down past the pointer's tip, POINTER / √2 ≈ 11.3 below the edge.
  cardPointerClip: { position: 'absolute', bottom: -12, width: POINTER_BOX, height: 13, overflow: 'hidden' },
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
