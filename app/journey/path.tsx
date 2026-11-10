import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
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
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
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
// The road behind the reader is lit (a solid gilt line through gilt seals),
// today's stop is the lamp (a terracotta seal in a warm pool of light, Psalm
// 119:105), and the road ahead is a dotted trail of unlit stops. Books open
// with a bookplate card, parts are marked on the road, quiz and detour stops
// sit between chapters as diamonds, and every book ends in a sealed milestone.
// ─────────────────────────────────────────────────────────────────────────────

type Pal = {
  bg: readonly [string, string, string];
  bgFlat: string;
  bgFlatClear: string;
  card: string;
  plate: readonly [string, string, string];
  lampCore: string;
  ink: string;
  ink2: string;
  ink3: string;
  ink4: string;
  gilt: string;
  giltSoft: string;
  giltLine: string;
  giltFaint: string;
  doneGrad: readonly [string, string, string];
  doneInk: string;
  accentGrad: readonly [string, string, string];
  accentTopEdge: string;
  onAccent: string;
  actionShadow: string;
  shadow: string;
  lockedFill: string;
  statusBar: 'light' | 'dark';
};

const palette: Record<'light' | 'dark', Pal> = {
  light: {
    bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'],
    bgFlat: '#FBF5EC',
    bgFlatClear: 'rgba(251, 245, 236, 0)',
    card: '#FFFCF6',
    plate: ['#FFFDF8', '#FCF6EC', '#FAF3E5'],
    lampCore: '#F2C277',
    ink: '#2A1B10',
    ink2: '#5A4632',
    ink3: '#8A7156',
    ink4: '#B6A088',
    gilt: Colors.light.journeyGilt,
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    giltLine: 'rgba(168, 102, 42, 0.26)',
    giltFaint: 'rgba(168, 102, 42, 0.16)',
    doneGrad: ['#D2A465', '#B77F41', '#9C652A'],
    doneInk: '#FFF7EE',
    accentGrad: ['#D8814A', '#C56A30', '#AC551E'],
    accentTopEdge: 'rgba(255, 232, 204, 0.55)',
    onAccent: '#FFF7EE',
    actionShadow: '#9A4E1C',
    shadow: '#7A4E22',
    lockedFill: '#FFFCF6',
    statusBar: 'dark',
  },
  dark: {
    bg: ['#171513', '#141210', '#111010'],
    bgFlat: '#151312',
    bgFlatClear: 'rgba(21, 19, 18, 0)',
    card: '#252321',
    plate: ['#2A2825', '#242220', '#1F1D1B'],
    lampCore: '#E8A75C',
    ink: '#F7F2E8',
    ink2: '#E4DDD0',
    ink3: '#C2BAAA',
    ink4: '#8F877B',
    gilt: Colors.dark.journeyGilt,
    giltSoft: 'rgba(224, 178, 110, 0.42)',
    giltLine: 'rgba(224, 178, 110, 0.22)',
    giltFaint: 'rgba(224, 178, 110, 0.13)',
    doneGrad: ['#EBC88E', '#D6AA68', '#BC8F4C'],
    doneInk: '#1D1206',
    accentGrad: ['#E5AC72', '#D6935C', '#BC7844'],
    accentTopEdge: 'rgba(255, 228, 196, 0.5)',
    onAccent: '#1D1206',
    actionShadow: '#6E3F18',
    shadow: '#000000',
    lockedFill: '#1F1D1B',
    statusBar: 'light',
  },
};

// ── Road geometry ────────────────────────────────────────────────────────────
const DOT = 56;
const CURRENT = 78;
const SPECIAL = 44; // the diamond's side; it stands ~62 tall when turned
const SPECIAL_H = 62;
const PART_H = 58;
const MILESTONE = 104;
const MILESTONE_CAPTION = 64;
const GAP = 40; // clear space between neighbouring stops
const CALLOUT_ROOM = 150; // room above today's stop for its card
const SEGMENT_TOP = 46;
const SEGMENT_BOTTOM = 34;

type Placed = { node: PathNode; x: number; y: number; h: number };

function nodeHeight(node: PathNode): number {
  switch (node.kind) {
    case 'chapter': return node.state === 'current' ? CURRENT : DOT;
    case 'quiz':
    case 'detour': return SPECIAL_H;
    case 'part': return PART_H;
    case 'milestone': return MILESTONE;
  }
}

function layoutSection(view: PathSectionView, width: number): { placed: Placed[]; height: number } {
  const center = width / 2;
  const amp = Math.min(92, width * 0.23);
  const placed: Placed[] = [];
  let y = SEGMENT_TOP;
  let step = 1;
  let dir = 1;
  view.nodes.forEach((node, i) => {
    const h = nodeHeight(node);
    if (i === 0) y += h / 2;
    else y += placed[i - 1].h / 2 + GAP + h / 2;
    if (node.kind === 'chapter' && node.state === 'current') y += CALLOUT_ROOM;
    let x = center;
    if (node.kind === 'part') {
      step = 1;
      dir = node.number % 2 === 1 ? 1 : -1;
    } else if (node.kind === 'chapter' || node.kind === 'quiz' || node.kind === 'detour') {
      x = center + dir * amp * Math.sin((step * Math.PI) / 4);
      step++;
    }
    placed.push({ node, x, y, h });
  });
  const last = placed[placed.length - 1];
  return { placed, height: last.y + last.h / 2 + MILESTONE_CAPTION + SEGMENT_BOTTOM };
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

export default function ReadingPathScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const { width, height: viewportH } = useWindowDimensions();
  const { active, history, startStarter } = useJourney();

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    }, []),
  );

  const road: ReadingPathView = useMemo(() => buildReadingPath(active, history), [active, history]);
  const layouts = useMemo(() => road.sections.map(s => layoutSection(s, width)), [road, width]);

  // ── Scroll tracking: which book/part is under the top bar, whether today's
  // stop is on screen, and the one-time jump to today on open.
  const scrollRef = useRef<ScrollView>(null);
  const segmentTops = useRef<Record<string, number>>({});
  const headerTops = useRef<Record<string, number>>({});
  const firstPlateBottom = useRef<number | null>(null);
  const [measured, setMeasured] = useState(0);
  const didInitialScroll = useRef(false);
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
    headerTops.current[key] = roadTop + e.nativeEvent.layout.y;
    if (key === road.sections[0]?.section.key) {
      firstPlateBottom.current = roadTop + e.nativeEvent.layout.y + e.nativeEvent.layout.height;
    }
  };

  // Jump to today's stop once everything above it has a position.
  if (
    !didInitialScroll.current &&
    currentAbsY != null &&
    measured >= road.sections.length
  ) {
    didInitialScroll.current = true;
    const target = Math.max(0, currentAbsY - viewportH * 0.52);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: target, animated: false }));
  }

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    // Only re-render when the top bar's label or the jump button would change.
    setScrollY(prev => (Math.abs(prev - y) > 24 ? y : prev));
  };

  // The book and part under the top bar.
  const probe = scrollY + topBarH + 40;
  let barSection = road.sections[Math.max(0, currentSectionIndex)];
  let barPart: string | null = null;
  road.sections.forEach((s, i) => {
    const top = headerTops.current[s.section.key];
    if (top != null && top <= probe) {
      barSection = s;
      barPart = null;
      const segTop = segmentTops.current[s.section.key];
      if (segTop != null) {
        for (const pl of layouts[i].placed) {
          if (pl.node.kind === 'part' && segTop + pl.y <= probe) barPart = `Part ${pl.node.number} · ${pl.node.title}`;
        }
      }
    }
  });

  // While the first book's plate is still under the bar, the bar names the
  // whole road instead of repeating the plate.
  const overview = firstPlateBottom.current == null || scrollY + topBarH < firstPlateBottom.current - 30;
  const roadNames = Array.from(new Set(road.sections.map(s => s.section.bookName))).join(' · ');

  const jumpDir: 'up' | 'down' | null = currentAbsY == null
    ? null
    : currentAbsY < scrollY + topBarH
      ? 'up'
      : currentAbsY > scrollY + viewportH - 90
        ? 'down'
        : null;

  function jumpToToday() {
    if (currentAbsY == null) return;
    Haptics.selectionAsync();
    scrollRef.current?.scrollTo({ y: Math.max(0, currentAbsY - viewportH * 0.52), animated: true });
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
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

  return (
    <View style={[styles.root, { backgroundColor: p.bgFlat }]}>
      <StatusBar style={p.statusBar} />
      <LinearGradient colors={p.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />

      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={32}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: roadTop, paddingBottom: insets.bottom + 72 }}
      >
        <Animated.View entering={FadeIn.duration(320)}>
          {/* Plates and segments are direct children so every onLayout y is
              measured from the same origin (the top of the road). */}
          {road.sections.flatMap((s, i) => [
            <View key={`${s.section.key}:plate`} onLayout={onHeaderLayout(s.section.key)}>
              <BookPlate view={s} p={p} />
            </View>,
            <View key={`${s.section.key}:road`} onLayout={onSegmentLayout(s.section.key)}>
              <Segment
                view={s}
                layout={layouts[i]}
                width={width}
                p={p}
                road={road}
                onPressStop={node => pressStop(s, node)}
                onBegin={() => begin(s)}
                onOpenDay={openDay}
              />
            </View>,
          ])}
          <Text style={[styles.roadEnd, { color: p.ink3 }]}>More of the road is being written.</Text>
        </Animated.View>
      </ScrollView>

      {/* The top bar: back, and the book and part you're looking at. */}
      <View style={[styles.topBar, { height: topBarH + 40 }]} pointerEvents="box-none">
        <LinearGradient
          colors={[p.bgFlat, p.bgFlat, p.bgFlatClear]}
          locations={[0, 0.74, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={[styles.topRow, { marginTop: insets.top }]} pointerEvents="box-none">
          <Pressable onPress={leave} hitSlop={12} style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}>
            <Ionicons name="chevron-back" size={26} color={p.gilt} />
          </Pressable>
          <View style={styles.topTitles} pointerEvents="none">
            <Text style={[styles.topEyebrow, { color: p.gilt }]} numberOfLines={1}>
              {overview ? 'YOUR JOURNEY' : barSection.section.title.toUpperCase()}
            </Text>
            <Text style={[styles.topPart, { color: p.ink2 }]} numberOfLines={1}>
              {overview ? roadNames : barPart ?? barSection.section.subtitle}
            </Text>
          </View>
          <View style={styles.back} />
        </View>
      </View>

      {/* Back to today, when today's stop has scrolled out of view. */}
      {jumpDir && (
        <Animated.View entering={FadeIn.duration(180)} style={[styles.jumpWrap, { bottom: insets.bottom + 22 }]}>
          <Pressable
            onPress={jumpToToday}
            style={({ pressed }) => [
              styles.jump,
              { backgroundColor: p.card, borderColor: p.giltLine, shadowColor: p.shadow, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Ionicons name={jumpDir === 'up' ? 'arrow-up' : 'arrow-down'} size={18} color={p.gilt} />
            <Text style={[styles.jumpText, { color: p.gilt }]}>TODAY</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

// ── A book's opening: a small bookplate card on the road ────────────────────
function BookPlate({ view, p }: { view: PathSectionView; p: Pal }) {
  const { section, state, chaptersDone, chapterCount } = view;
  const written = section.starterKey != null;
  const eyebrow = state === 'done'
    ? 'FINISHED'
    : state === 'current'
      ? `${chaptersDone} OF ${chapterCount} CHAPTERS READ`
      : written
        ? `${chapterCount} CHAPTERS`
        : `COMING UP · ${chapterCount} CHAPTERS`;
  const upcoming = state === 'upcoming';
  return (
    <View style={styles.plateZone}>
      <View style={[styles.plateLift, { shadowColor: p.shadow, shadowOpacity: upcoming ? 0.08 : 0.18, opacity: upcoming ? 0.72 : 1 }]}>
        <View style={styles.plateClip}>
          <LinearGradient colors={p.plate} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
          <View style={[styles.plateFrame, { borderColor: p.giltSoft }]} pointerEvents="none" />
          <View style={styles.plateBody}>
            <Text style={[styles.plateEyebrow, { color: p.gilt }]} numberOfLines={1}>{eyebrow}</Text>
            <WrapText text={section.title} style={[styles.plateTitle, { color: p.ink }]} maxLines={2} />
            <WrapText text={section.subtitle} style={[styles.plateSubtitle, { color: p.ink3 }]} maxLines={2} />
            {state === 'current' ? (
              <View style={[styles.plateTrack, { backgroundColor: p.giltFaint }]}>
                <View style={[styles.plateFill, { backgroundColor: p.gilt, width: `${Math.max(3, (chaptersDone / chapterCount) * 100)}%` }]} />
              </View>
            ) : (
              <View style={styles.ornament}>
                <View style={[styles.ornRule, { backgroundColor: p.giltSoft }]} />
                <View style={[styles.ornLozenge, { borderColor: p.gilt }]} />
                <View style={[styles.ornRule, { backgroundColor: p.giltSoft }]} />
              </View>
            )}
          </View>
        </View>
        <View style={[styles.plateBorder, { borderColor: p.giltLine }]} pointerEvents="none" />
      </View>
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
  onPressStop,
  onBegin,
  onOpenDay,
}: {
  view: PathSectionView;
  layout: { placed: Placed[]; height: number };
  width: number;
  p: Pal;
  road: ReadingPathView;
  onPressStop: (node: PathNode) => void;
  onBegin: () => void;
  onOpenDay: (dayIndex: number) => void;
}) {
  const { placed, height } = layout;
  const center = width / 2;

  // The road: lit through the last stop reached, a dotted trail after it. It
  // starts at the bookplate above and runs on to the next book below.
  // The road ends at the milestone; below its caption a short tail carries on
  // to the next book.
  const points = [{ x: center, y: 0 }, ...placed.map(pl => ({ x: pl.x, y: pl.y }))];
  let lastLit = -1;
  placed.forEach((pl, i) => { if (isReached(pl.node)) lastLit = i; });
  const end = placed[placed.length - 1];
  const milestoneDone = end.node.kind === 'milestone' && isReached(end.node);
  const litEnd = lastLit < 0 ? 0 : lastLit + 1;
  const litPath = roadPath(points.slice(0, litEnd + 1));
  const aheadPath = roadPath(points.slice(litEnd));
  const tailTop = end.y + end.h / 2 + MILESTONE_CAPTION;
  const tailPath = `M ${center} ${tailTop} L ${center} ${height}`;

  const current = placed.find(pl => pl.node.kind === 'chapter' && pl.node.state === 'current') ?? null;
  const milestone = placed.find(pl => pl.node.kind === 'milestone' && pl.node.state === 'done') ?? null;
  const gradientId = `lamp-${view.section.key}`;
  const sealGlowId = `seal-${view.section.key}`;

  return (
    <View style={{ height }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={p.lampCore} stopOpacity={0.7} />
            <Stop offset="0.45" stopColor={p.lampCore} stopOpacity={0.26} />
            <Stop offset="1" stopColor={p.lampCore} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={sealGlowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={p.lampCore} stopOpacity={0.4} />
            <Stop offset="1" stopColor={p.lampCore} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {current && <Circle cx={current.x} cy={current.y} r={170} fill={`url(#${gradientId})`} />}
        {milestone && <Circle cx={milestone.x} cy={milestone.y} r={110} fill={`url(#${sealGlowId})`} />}
        {aheadPath ? (
          <Path d={aheadPath} stroke={p.giltSoft} strokeWidth={3.4} strokeLinecap="round" strokeDasharray="0.1 11" fill="none" />
        ) : null}
        {litPath ? (
          <Path d={litPath} stroke={p.gilt} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75} />
        ) : null}
        {milestoneDone ? (
          <Path d={tailPath} stroke={p.gilt} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75} />
        ) : (
          <Path d={tailPath} stroke={p.giltSoft} strokeWidth={3.4} strokeLinecap="round" strokeDasharray="0.1 11" fill="none" />
        )}
      </Svg>

      {placed.map(pl => (
        <Stop_ key={pl.node.key} placed={pl} width={width} p={p} onPress={() => onPressStop(pl.node)} />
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
        />
      )}
    </View>
  );
}

// ── A single stop, with its caption beside it ──────────────────────────────
function Stop_({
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
  const center = width / 2;

  if (node.kind === 'part') {
    return (
      <View style={[styles.partRow, { top: y - PART_H / 2, height: PART_H }]} pointerEvents="none">
        <View style={[styles.partPill, { backgroundColor: p.card, borderColor: node.reached ? p.giltSoft : p.giltLine }]}>
          <Text style={[styles.partEyebrow, { color: node.reached ? p.gilt : p.ink4 }]}>PART {node.number}</Text>
          <Text style={[styles.partTitle, { color: node.reached ? p.ink2 : p.ink3 }]} numberOfLines={1}>{node.title}</Text>
        </View>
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
          <View style={[styles.milestoneRing, { borderColor: done ? p.gilt : p.giltLine }]} />
          <View
            style={[
              styles.milestoneSeal,
              done
                ? { shadowColor: p.actionShadow, shadowOpacity: 0.3 }
                : { backgroundColor: p.lockedFill, borderColor: p.giltLine, borderWidth: 1, shadowOpacity: 0 },
            ]}
          >
            {done && (
              <>
                <LinearGradient colors={p.doneGrad} style={StyleSheet.absoluteFill} />
                <View style={[styles.sealInnerRing, { borderColor: 'rgba(255, 247, 238, 0.45)' }]} />
              </>
            )}
            <Text style={[styles.milestoneLetter, { color: done ? p.doneInk : p.ink4 }]}>{node.initial}</Text>
          </View>
        </Pressable>
        <View style={[styles.milestoneCaption, { top: y + MILESTONE / 2 + 10 }]} pointerEvents="none">
          <Text style={[styles.captionEyebrow, { color: done ? p.gilt : p.ink4 }]}>MILESTONE</Text>
          <Text style={[styles.milestoneTitle, { color: done ? p.ink : p.ink3 }]}>{node.title}</Text>
        </View>
      </>
    );
  }

  // Chapter and special stops: a seal or a diamond, captioned on the roomier side.
  const size = node.kind === 'chapter' ? (node.state === 'current' ? CURRENT : DOT) : SPECIAL;
  const half = node.kind === 'chapter' ? size / 2 : SPECIAL_H / 2;
  const captionOnLeft = x > center + 1;
  const captionGap = 16;
  const captionStyle = captionOnLeft
    ? { left: 20, width: Math.max(80, x - half - captionGap - 20), alignItems: 'flex-end' as const }
    : { left: x + half + captionGap, width: Math.max(80, width - 20 - (x + half + captionGap)), alignItems: 'flex-start' as const };
  const textAlign = captionOnLeft ? 'right' as const : 'left' as const;

  let caption: { title: string; sub: string | null; strong: boolean } | null = null;
  if (node.kind === 'chapter' && node.state !== 'current') {
    caption = { title: node.label, sub: node.theme, strong: node.state === 'done' };
  } else if (node.kind === 'quiz' || node.kind === 'detour') {
    caption = { title: node.label, sub: node.detail, strong: node.state === 'done' };
  }

  return (
    <>
      {node.kind === 'chapter' ? (
        <ChapterSeal node={node} x={x} y={y} p={p} onPress={onPress} />
      ) : (
        <SpecialDiamond node={node} x={x} y={y} p={p} onPress={onPress} />
      )}
      {caption && (
        <View style={[styles.caption, captionStyle, { top: y - 34, height: 68 }]} pointerEvents="none">
          <Text
            style={[styles.captionTitle, { color: caption.strong ? p.ink : p.ink3, textAlign }]}
            numberOfLines={1}
          >
            {caption.title}
          </Text>
          {caption.sub ? (
            <WrapText
              text={caption.sub}
              style={[styles.captionSub, { color: caption.strong ? p.ink3 : p.ink4, textAlign }]}
              maxLines={2}
            />
          ) : null}
        </View>
      )}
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
          ? { shadowColor: p.actionShadow, shadowOpacity: 0.22 }
          : { backgroundColor: p.lockedFill, borderColor: p.giltLine, borderWidth: 1.2, shadowOpacity: 0 },
      ]}
    >
      {done && (
        <View style={styles.sealClip}>
          <LinearGradient colors={p.doneGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={[styles.sealTopEdge, { backgroundColor: p.accentTopEdge }]} />
          <View style={[styles.sealInnerRing, { borderColor: 'rgba(255, 247, 238, 0.42)' }]} />
        </View>
      )}
      {!done && <View style={[styles.sealInnerRing, { borderColor: p.giltFaint }]} />}
      <Text style={[styles.sealNumber, { color: done ? p.doneInk : p.ink4 }]}>{node.chapter}</Text>
      {done && (
        <View style={[styles.doneBadge, { backgroundColor: p.card, borderColor: p.gilt }]}>
          <Ionicons name="checkmark" size={11} color={p.gilt} />
        </View>
      )}
    </Pressable>
  );
}

// Today's stop: the lamp — a larger terracotta seal with a slow ring of light.
function LampSeal({ chapter, x, y, p, onPress }: { chapter: number; x: number; y: number; p: Pal; onPress: () => void }) {
  const pulse = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      pulse.value = 0;
      pulse.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false);
    }, [pulse]),
  );
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.42 }],
  }));
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.abs, styles.lampRing, { left: x - CURRENT / 2, top: y - CURRENT / 2, width: CURRENT, height: CURRENT, borderColor: p.gilt }, ringStyle]}
      />
      <View
        pointerEvents="none"
        style={[styles.abs, styles.lampHalo, { left: x - CURRENT / 2 - 9, top: y - CURRENT / 2 - 9, width: CURRENT + 18, height: CURRENT + 18, borderColor: p.giltSoft }]}
      />
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.abs,
          styles.seal,
          {
            left: x - CURRENT / 2,
            top: y - CURRENT / 2,
            width: CURRENT,
            height: CURRENT,
            shadowColor: p.actionShadow,
            shadowOpacity: 0.36,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
        ]}
      >
        <View style={styles.sealClip}>
          <LinearGradient colors={p.accentGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={[styles.sealTopEdge, { backgroundColor: p.accentTopEdge }]} />
          <View style={[styles.sealInnerRing, { borderColor: 'rgba(255, 247, 238, 0.45)' }]} />
        </View>
        <Text style={[styles.lampNumber, { color: p.onAccent }]}>{chapter}</Text>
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
  const ink = done ? p.doneInk : p.ink4;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={[styles.abs, { left: x - SPECIAL_H / 2, top: y - SPECIAL_H / 2, width: SPECIAL_H, height: SPECIAL_H, alignItems: 'center', justifyContent: 'center' }]}
    >
      <View
        style={[
          styles.diamond,
          done
            ? { shadowColor: p.actionShadow, shadowOpacity: 0.22 }
            : { backgroundColor: p.lockedFill, borderColor: p.giltSoft, borderWidth: 1.2, shadowOpacity: 0 },
        ]}
      >
        {done && <LinearGradient colors={p.doneGrad} style={[StyleSheet.absoluteFill, { borderRadius: 11 }]} />}
      </View>
      {node.kind === 'quiz' ? (
        <Text style={[styles.quizGlyph, { color: ink }]}>?</Text>
      ) : (
        <Ionicons name="trail-sign-outline" size={19} color={ink} />
      )}
    </Pressable>
  );
}

// ── Today's card, floating above the lamp ──────────────────────────────────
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
}) {
  const cardW = Math.min(270, width - 40);
  const left = Math.min(Math.max(placed.x - cardW / 2, 20), width - 20 - cardW);
  const bottom = segmentHeight - (placed.y - CURRENT / 2 - 22);
  const pointerLeft = placed.x - left - 8;

  const written = node.dayIndex != null;
  let eyebrow: string;
  let title: string;
  let sub: string | null = null;
  let action: { label: string; onPress: () => void; quiet?: boolean } | null = null;

  if (!written) {
    eyebrow = 'COMING SOON';
    title = node.label;
    sub = 'The guide for this chapter is still being written.';
  } else if (view.isActive && resting) {
    eyebrow = 'UNTIL TOMORROW';
    title = node.theme ?? node.label;
    sub = node.hook;
    action = { label: 'READ AHEAD', onPress: () => onOpenDay(node.dayIndex!), quiet: true };
  } else if (view.isActive) {
    eyebrow = `TODAY · ${node.label.toUpperCase()}`;
    title = node.theme ?? node.label;
    sub = node.hook;
    action = { label: view.chaptersDone > 0 ? 'Continue' : 'Begin', onPress: () => onOpenDay(node.dayIndex!) };
  } else {
    eyebrow = `START HERE · ${node.label.toUpperCase()}`;
    title = node.theme ?? node.label;
    sub = node.hook;
    action = { label: 'Begin', onPress: onBegin };
  }

  return (
    <View
      style={[styles.callout, { left, width: cardW, bottom, backgroundColor: p.card, borderColor: p.giltLine, shadowColor: p.shadow }]}
    >
      <Text style={[styles.calloutEyebrow, { color: p.gilt }]} numberOfLines={1}>{eyebrow}</Text>
      <WrapText text={title} style={[styles.calloutTitle, { color: p.ink }]} maxLines={2} />
      {sub ? <WrapText text={sub} style={[styles.calloutSub, { color: p.ink3 }]} maxLines={2} /> : null}
      {action ? (
        action.quiet ? (
          <Pressable onPress={action.onPress} hitSlop={10} style={({ pressed }) => [styles.calloutQuiet, { opacity: pressed ? 0.5 : 1 }]}>
            <Text style={[styles.calloutQuietText, { color: p.gilt }]}>
              {action.label}
              <Text style={styles.calloutQuietArrow}>{' →'}</Text>
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={action.onPress}
            style={({ pressed }) => [styles.calloutCta, { shadowColor: p.actionShadow, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
          >
            <LinearGradient colors={p.accentGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 21 }]} />
            <Text style={[styles.calloutCtaText, { color: p.onAccent }]}>{action.label}</Text>
            <Text style={[styles.calloutCtaText, { color: p.onAccent }]}>→</Text>
          </Pressable>
        )
      ) : null}
      <View
        style={[styles.calloutPointer, { left: pointerLeft, backgroundColor: p.card, borderColor: p.giltLine }]}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  abs: { position: 'absolute' },

  // Top bar
  topBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  topRow: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topTitles: { flex: 1, alignItems: 'center' },
  topEyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 3, includeFontPadding: false },
  topPart: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, marginTop: 3, includeFontPadding: false },

  // Bookplate
  plateZone: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 18 },
  plateLift: {
    alignSelf: 'stretch',
    borderRadius: 20,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  plateClip: { borderRadius: 20, overflow: 'hidden' },
  plateFrame: {
    position: 'absolute',
    top: 11,
    left: 11,
    right: 11,
    bottom: 11,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  plateBorder: { ...StyleSheet.absoluteFillObject, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth },
  plateBody: { alignItems: 'center', paddingHorizontal: 30, paddingTop: 30, paddingBottom: 26 },
  plateEyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.8, textAlign: 'center' },
  plateTitle: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 31,
    lineHeight: 37,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 10,
    alignSelf: 'stretch',
  },
  plateSubtitle: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15.5,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 6,
    alignSelf: 'stretch',
  },
  plateTrack: { alignSelf: 'stretch', height: 3, borderRadius: 1.5, marginTop: 18, marginHorizontal: 24, overflow: 'hidden' },
  plateFill: { height: 3, borderRadius: 1.5 },
  ornament: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  ornRule: { width: 30, height: StyleSheet.hairlineWidth },
  ornLozenge: { width: 6, height: 6, borderWidth: 1, transform: [{ rotate: '45deg' }] },

  // Part markers on the road
  partRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  partPill: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 300,
  },
  partEyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 2.6, includeFontPadding: false },
  partTitle: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, marginTop: 2, includeFontPadding: false },

  // Seals
  seal: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  sealClip: { ...StyleSheet.absoluteFillObject, borderRadius: 999, overflow: 'hidden' },
  sealTopEdge: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  sealInnerRing: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sealNumber: { fontFamily: 'Newsreader_500Medium', fontSize: 21, includeFontPadding: false, marginTop: -1 },
  doneBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lampNumber: { fontFamily: 'Newsreader_500Medium', fontSize: 30, includeFontPadding: false, marginTop: -2 },
  lampRing: { borderRadius: 999, borderWidth: 1.5 },
  lampHalo: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth },

  // Specials
  diamond: {
    position: 'absolute',
    width: SPECIAL,
    height: SPECIAL,
    borderRadius: 11,
    transform: [{ rotate: '45deg' }],
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
    overflow: 'visible',
  },
  quizGlyph: { fontFamily: 'Newsreader_500Medium_Italic', fontSize: 23, includeFontPadding: false, marginTop: -2 },

  // Milestone
  milestoneRing: { ...StyleSheet.absoluteFillObject, borderRadius: 999, borderWidth: 1 },
  milestoneSeal: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
  },
  milestoneLetter: { fontFamily: 'Newsreader_300Light_Italic', fontSize: 42, includeFontPadding: false, marginTop: -3 },
  milestoneCaption: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  milestoneTitle: { fontFamily: 'Newsreader_400Regular', fontSize: 19, marginTop: 4, includeFontPadding: false },

  // Captions
  caption: { position: 'absolute', justifyContent: 'center' },
  captionEyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 2.6, includeFontPadding: false },
  captionTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 15.5, includeFontPadding: false },
  captionSub: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 13.5, lineHeight: 18, marginTop: 2, alignSelf: 'stretch' },

  // Today's card
  callout: {
    position: 'absolute',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
    alignItems: 'center',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  calloutEyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4, textAlign: 'center' },
  calloutTitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
    textAlign: 'center',
    marginTop: 6,
    alignSelf: 'stretch',
  },
  calloutSub: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 4,
    alignSelf: 'stretch',
  },
  calloutCta: {
    marginTop: 14,
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  calloutCtaText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, includeFontPadding: false },
  calloutQuiet: { marginTop: 12, paddingVertical: 4 },
  calloutQuietText: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 3, includeFontPadding: false },
  calloutQuietArrow: { fontFamily: 'Newsreader_400Regular', fontSize: 12, letterSpacing: 0 },
  calloutPointer: {
    position: 'absolute',
    bottom: -8,
    width: 16,
    height: 16,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: '45deg' }],
  },

  // Jump to today
  jumpWrap: { position: 'absolute', right: 20 },
  jump: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  jumpText: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4, includeFontPadding: false },

  roadEnd: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    textAlign: 'center',
    marginTop: 26,
  },
});
