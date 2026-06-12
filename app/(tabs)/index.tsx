import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';
import { Colors } from '@/constants/Colors';
import { fetchChapter, type BibleVerse } from '@/lib/bibleApi';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useStreak } from '@/lib/useStreak';
import { setVerseTarget } from '@/lib/verseTarget';
import { generateQuickPrayer } from '@/lib/quickPrayer';
import { generateDevotional } from '@/lib/quickDevotional';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = Easing.out(Easing.cubic);

// ─────────────────────────────────────────────────────────────────────────────
// Daily verse — curated rotation (KJV, public domain), chosen by day of the
// year so it changes at midnight. The plate renders the verse on its actual
// Bible page: the chapter is fetched (KJV) and the verses around it shown in
// recessed ink with the day's verse highlighted. The curated text below is the
// offline fallback — ~tildes~ and |pipes| are legacy emphasis/line-break
// markup from the old display layout, stripped before rendering.
// ─────────────────────────────────────────────────────────────────────────────
type DailyVerse = {
  text: string;
  ref: string;
  bookId: string;
  chapter: number;
  verse: number;
};

const DAILY_VERSES: DailyVerse[] = [
  { text: 'Be ~still~, and know|that I am God.', ref: 'Psalm 46:10', bookId: 'psalms', chapter: 46, verse: 10 },
  { text: 'The LORD is|my ~shepherd~;|I shall not want.', ref: 'Psalm 23:1', bookId: 'psalms', chapter: 23, verse: 1 },
  { text: 'Trust in the LORD|with all thine ~heart~;|and lean not unto thine|own understanding.', ref: 'Proverbs 3:5', bookId: 'proverbs', chapter: 3, verse: 5 },
  { text: 'Come unto me,|all ye that labour|and are heavy laden,|and I will give you ~rest~.', ref: 'Matthew 11:28', bookId: 'matthew', chapter: 11, verse: 28 },
  { text: 'Thy word is a ~lamp~|unto my feet,|and a light|unto my path.', ref: 'Psalm 119:105', bookId: 'psalms', chapter: 119, verse: 105 },
  { text: 'Fear thou not;|for I am ~with thee~:|be not dismayed;|for I am thy God.', ref: 'Isaiah 41:10', bookId: 'isaiah', chapter: 41, verse: 10 },
  { text: 'They are new|every ~morning~:|great is thy|faithfulness.', ref: 'Lamentations 3:23', bookId: 'lamentations', chapter: 3, verse: 23 },
  { text: 'The LORD is my ~light~|and my salvation;|whom shall I fear?', ref: 'Psalm 27:1', bookId: 'psalms', chapter: 27, verse: 1 },
  { text: '~Peace~ I leave with you,|my peace I give unto you:|not as the world giveth,|give I unto you.', ref: 'John 14:27', bookId: 'john', chapter: 14, verse: 27 },
  { text: 'But they that ~wait~|upon the LORD shall|renew their strength;|they shall mount up|with wings as eagles.', ref: 'Isaiah 40:31', bookId: 'isaiah', chapter: 40, verse: 31 },
  { text: 'O ~taste and see~|that the LORD is good:|blessed is the man|that trusteth in him.', ref: 'Psalm 34:8', bookId: 'psalms', chapter: 34, verse: 8 },
  { text: 'But seek ye ~first~|the kingdom of God,|and his righteousness;|and all these things|shall be added unto you.', ref: 'Matthew 6:33', bookId: 'matthew', chapter: 6, verse: 33 },
  { text: 'I will lift up mine eyes|unto the ~hills~,|from whence cometh my help.', ref: 'Psalm 121:1', bookId: 'psalms', chapter: 121, verse: 1 },
  { text: 'For we walk by ~faith~,|not by sight.', ref: '2 Corinthians 5:7', bookId: '2+corinthians', chapter: 5, verse: 7 },
  { text: '~Delight~ thyself|also in the LORD;|and he shall give thee|the desires of thine heart.', ref: 'Psalm 37:4', bookId: 'psalms', chapter: 37, verse: 4 },
  { text: 'I am the ~light~ of the world:|he that followeth me|shall not walk in darkness,|but shall have the light of life.', ref: 'John 8:12', bookId: 'john', chapter: 8, verse: 12 },
  { text: 'And the ~peace~ of God,|which passeth all understanding,|shall keep your hearts and minds|through Christ Jesus.', ref: 'Philippians 4:7', bookId: 'philippians', chapter: 4, verse: 7 },
  { text: 'Be strong and of a good ~courage~;|be not afraid:|for the LORD thy God is with thee|whithersoever thou goest.', ref: 'Joshua 1:9', bookId: 'joshua', chapter: 1, verse: 9 },
  { text: 'And we know that all things|work together for ~good~|to them that love God.', ref: 'Romans 8:28', bookId: 'romans', chapter: 8, verse: 28 },
  { text: 'The LORD thy God|in the midst of thee is ~mighty~;|he will save, he will rejoice|over thee with joy.', ref: 'Zephaniah 3:17', bookId: 'zephaniah', chapter: 3, verse: 17 },
  { text: 'This is the ~day~|which the LORD hath made;|we will rejoice|and be glad in it.', ref: 'Psalm 118:24', bookId: 'psalms', chapter: 118, verse: 24 },
];

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// ─────────────────────────────────────────────────────────────────────────────
// The material system. One rule governs every surface: only opaque surfaces
// carry shadows. Five modules, five distinct constructions — bare type, the
// espresso plate, the fused ivory reply card, a single translucent ribbon row,
// and a containerless margin-rule block. Nothing repeats.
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
    bg: '#0A0B0D',
    overlay: 'transparent',
    floor: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.35)'] as [string, string],
    plate: ['#3B2817', '#2E1D0F', '#2A1B0D'] as [string, string, string],
    plateAmbient: 0.5,
    plateKey: 0.35,
    plateContact: 0.3,
    glow: '#D89A5A',
    glowFill: 'rgba(216, 154, 90, 0.8)',
    breathMark: 'rgba(217, 169, 113, 0.62)',
    shadow: '#000000',
    shadowDeep: '#000000',
    gilt: '#C8955F',
    giltFrame: 'rgba(217, 169, 113, 0.32)',
    giltRule: 'rgba(217, 169, 113, 0.50)',
    plateInk: '#F7EEDF',
    readerFade: ['rgba(20, 18, 16, 0)', '#141210'] as [string, string],
    plateAction: 'rgba(217, 163, 107, 0.62)',
    card: 'rgba(255, 255, 255, 0.06)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    cardInk: '#F1EEE8',
    placeholder: '#9A9791',
    divider: 'rgba(255, 255, 255, 0.10)',
    rowFill: 'rgba(255, 255, 255, 0.07)',
    rowFillPressed: 'rgba(255, 255, 255, 0.12)',
    threadRule: 'rgba(206, 123, 69, 0.40)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentPressed: '#B96834',
    onAccent: '#23170C',
    accentTint: 'rgba(206, 123, 69, 0.13)',
    accentBorder: 'rgba(206, 123, 69, 0.34)',
  },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// A verse exactly as the Bible tab sets it — same anatomy as bible.tsx's
// VerseRow (small semibold accent number, Newsreader body, per-line golden
// highlight rectangles measured with onTextLayout), scaled to the card's
// typography so the excerpt reads as the reader in miniature.
// ─────────────────────────────────────────────────────────────────────────────
const READER_HIGHLIGHT = '#F0C050'; // HIGHLIGHT_COLORS[0] in bible.tsx
const READER_FONT_SIZE = 17;
const READER_LINE_HEIGHT = 27;

type HighlightLine = { x: number; y: number; width: number };

function ReaderVerse({
  num,
  text,
  highlighted,
  colors,
}: {
  num: number;
  text: string;
  highlighted: boolean;
  colors: typeof Colors[keyof typeof Colors];
}) {
  const [lines, setLines] = useState<HighlightLine[]>([]);
  const highlightHeight = Math.min(READER_LINE_HEIGHT - 6, READER_FONT_SIZE + 6);

  return (
    <View>
      {highlighted &&
        lines.map((line, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: line.x,
              top: line.y + (READER_LINE_HEIGHT - highlightHeight) / 2,
              width: line.width,
              height: highlightHeight,
              backgroundColor: READER_HIGHLIGHT + '72',
              borderRadius: 4,
            }}
          />
        ))}
      <Text
        style={[styles.readerVerse, { color: colors.text }]}
        onTextLayout={
          highlighted
            ? (e) => setLines(e.nativeEvent.lines.map(l => ({ x: l.x, y: l.y, width: l.width })))
            : undefined
        }
      >
        <Text style={[styles.readerVerseNum, { color: colors.accent }]}>
          {num}{'  '}
        </Text>
        {text}
      </Text>
    </View>
  );
}

// The entrance plays on cold open only — replaying it on every tab return
// reads as jank rather than ceremony.
let entrancePlayed = false;

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useOnboardingProfile();
  const [lastRead, setLastRead] = useLastRead();
  const { highlights, notes, reflections, insights } = useLibrary();
  const [checkIn, setCheckIn] = useState('');
  const [prayer, setPrayer] = useState<string | null>(null);
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerError, setPrayerError] = useState<string | null>(null);
  const [devotional, setDevotional] = useState<string | null>(null);
  const [devotionalLoading, setDevotionalLoading] = useState(false);
  const [devotionalError, setDevotionalError] = useState<string | null>(null);

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';
  const day = dayOfYear(new Date());
  const verse = DAILY_VERSES[day % DAILY_VERSES.length];
  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  // Reading progress through the current book — clamped so chapter 1 still
  // shows a visible sliver rather than an empty track.
  const progressPct = Math.min(100, Math.max(5, Math.round((lastRead.chapter / book.chapters) * 100)));

  const activityTimestamps = useMemo(
    () => [...highlights, ...notes, ...reflections, ...insights].map(item => item.savedAt),
    [highlights, notes, reflections, insights],
  );
  const streak = useStreak(activityTimestamps);

  // Worth returning to: a saved highlight resurfaced to revisit, rotated by day
  // so a different one comes back each day. Hidden for readers with no
  // highlights yet — the card simply doesn't render.
  const returnVerse = useMemo(() => {
    if (highlights.length === 0) return null;
    const sorted = [...highlights].sort((a, b) => a.savedAt - b.savedAt);
    return sorted[day % sorted.length];
  }, [highlights, day]);

  // Pre-truncate so a very long verse doesn't dominate the card.
  const returnQuote = useMemo(() => {
    if (!returnVerse) return '';
    const t = returnVerse.verseText.trim().replace(/\s+/g, ' ');
    return t.length > 150 ? `${t.slice(0, 150).trimEnd()}…` : t;
  }, [returnVerse]);

  // The page — fetch the daily verse's chapter (KJV, cached in bibleApi) so
  // the plate can show the verse where it actually lives. Until it arrives
  // (or offline) the curated fallback renders the verse alone in the same
  // page style, so the plate is never empty.
  const [chapterVerses, setChapterVerses] = useState<BibleVerse[] | null>(null);
  useEffect(() => {
    let alive = true;
    setChapterVerses(null);
    fetchChapter(verse.bookId, verse.chapter, 'kjv')
      .then(data => { if (alive) setChapterVerses(data.verses); })
      .catch(() => {});
    return () => { alive = false; };
  }, [verse.bookId, verse.chapter]);

  // Build the excerpt: a short lead-in of preceding verses (≤160 chars, whole
  // verses only) so the highlighted verse is always fully visible, then
  // following verses (~300 chars) that run under the trailing fade — the
  // chapter visibly continues past the card.
  const pageExcerpt = useMemo(() => {
    const clean = (t: string) => t.replace(/\s+/g, ' ').trim();
    if (!chapterVerses) {
      return [{ verse: verse.verse, text: clean(verse.text.replace(/~/g, '').replace(/\|/g, ' ')) }];
    }
    const idx = chapterVerses.findIndex(v => v.verse === verse.verse);
    if (idx === -1) {
      return [{ verse: verse.verse, text: clean(verse.text.replace(/~/g, '').replace(/\|/g, ' ')) }];
    }
    let start = idx;
    let beforeChars = 0;
    while (start > 0) {
      const len = clean(chapterVerses[start - 1].text).length;
      if (beforeChars + len > 160) break;
      start -= 1;
      beforeChars += len;
    }
    let end = idx;
    let afterChars = 0;
    while (end < chapterVerses.length - 1 && afterChars < 300) {
      end += 1;
      afterChars += clean(chapterVerses[end].text).length;
    }
    return chapterVerses.slice(start, end + 1).map(v => ({ verse: v.verse, text: clean(v.text) }));
  }, [chapterVerses, verse]);

  // The reader's header line: "Philippians 4".
  const pageTitle = verse.ref.replace(/:\d+$/, '');
  const reader = Colors[scheme];

  // ── Entrance choreography — one pass, no loops ─────────────────────────────
  const initial = entrancePlayed ? 1 : 0;
  const a0 = useSharedValue(initial); // greeting
  const a1 = useSharedValue(initial); // the plate
  const a2 = useSharedValue(initial); // reply card
  const a3 = useSharedValue(initial); // continue row
  const a4 = useSharedValue(initial); // thread
  const press = useSharedValue(0);
  // The breath — a continuous, slow respiratory cycle (~4.5s in, ~4.5s out)
  // that drives the bloom behind the plate and the small mark beside the
  // eyebrow. Never stops; it is the screen's pulse.
  const breath = useSharedValue(0);

  useEffect(() => {
    if (entrancePlayed) return;
    entrancePlayed = true;
    a0.value = withTiming(1, { duration: 500, easing: EASE });
    a1.value = withDelay(60, withTiming(1, { duration: 700, easing: EASE }));
    a2.value = withDelay(200, withTiming(1, { duration: 550, easing: EASE }));
    a3.value = withDelay(300, withTiming(1, { duration: 550, easing: EASE }));
    a4.value = withDelay(380, withTiming(1, { duration: 550, easing: EASE }));
  }, [a0, a1, a2, a3, a4]);

  useEffect(() => {
    breath.value = withRepeat(
      withTiming(1, { duration: 4500, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [breath]);

  const headerStyle = useAnimatedStyle(() => ({
    opacity: a0.value,
    transform: [{ translateY: (1 - a0.value) * 8 }],
  }));
  // Press scale lives on the same wrapper as the shadows so the plate and its
  // shadow move as one object — scaling an inner view detaches the shadow.
  const plateStyle = useAnimatedStyle(() => ({
    opacity: a1.value,
    transform: [
      { translateY: (1 - a1.value) * 18 },
      { scale: 0.97 + a1.value * 0.03 - press.value * 0.015 },
    ],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: a2.value,
    transform: [{ translateY: (1 - a2.value) * 12 }],
  }));
  const rowStyle = useAnimatedStyle(() => ({
    opacity: a3.value,
    transform: [{ translateY: (1 - a3.value) * 10 }],
  }));
  const threadStyle = useAnimatedStyle(() => ({
    opacity: a4.value,
    transform: [{ translateY: (1 - a4.value) * 10 }],
  }));
  // The bloom breathes in opacity and scale; it also rides the plate's entrance
  // (a1) so it fades in with its object rather than glowing over empty space.
  const glowStyle = useAnimatedStyle(() => ({
    opacity: a1.value * (0.14 + breath.value * 0.46),
    transform: [{ scale: 0.9 + breath.value * 0.12 }],
  }));
  // The small mark beside the eyebrow pulses on the same breath — a legible cue
  // that the bloom is a breath, not just ambience.
  const breathMarkStyle = useAnimatedStyle(() => ({
    opacity: 0.28 + breath.value * 0.72,
    transform: [{ scale: 0.7 + breath.value * 0.6 }],
  }));

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    }, []),
  );

  function openVerse() {
    Haptics.selectionAsync();
    setVerseTarget(verse.verse);
    setLastRead({ bookId: verse.bookId, chapter: verse.chapter });
    router.navigate('/(tabs)/bible');
  }

  function openContinue() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/bible');
  }

  async function prayForThis() {
    const heart = checkIn.trim();
    if (!heart || prayerLoading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPrayerError(null);
    setPrayerLoading(true);
    try {
      const result = await generateQuickPrayer(heart);
      setPrayer(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setPrayerError(e instanceof Error ? e.message : 'Could not write a prayer right now. Please try again.');
    } finally {
      setPrayerLoading(false);
    }
  }

  function newPrayer() {
    Haptics.selectionAsync();
    setPrayer(null);
    setPrayerError(null);
    setCheckIn('');
  }

  function openStats() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/account');
  }

  function openPlace(place: { bookId: string; chapter: number; verse?: number; verseEnd?: number }) {
    Haptics.selectionAsync();
    if (place.verse != null) setVerseTarget(place.verse, place.verseEnd);
    setLastRead({ bookId: place.bookId, chapter: place.chapter });
    router.navigate('/(tabs)/bible');
  }

  async function reflectOnVerse() {
    if (!returnVerse || devotionalLoading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDevotionalError(null);
    setDevotionalLoading(true);
    try {
      const ref = `${returnVerse.bookName} ${returnVerse.chapter}:${returnVerse.verse}`;
      const result = await generateDevotional(returnVerse.verseText, ref);
      setDevotional(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setDevotionalError(e instanceof Error ? e.message : 'Could not write a devotional right now. Please try again.');
    } finally {
      setDevotionalLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: p.bg }]}
    >
      {/* ── The table: watercolor parchment, one thin calming wash ── */}
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#151515', '#101112', '#0A0B0D']}
          locations={[0, 0.46, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.overlay }]} />
        </>
      )}
      {/* Floor gradient — seats the lower content and the tab bar. */}
      <LinearGradient colors={p.floor} style={styles.floor} pointerEvents="none" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 120 }]}
      >
        {/* ── 1 · Greeting (bare type) + streak satellite ── */}
        <Animated.View style={[styles.header, headerStyle]}>
          <View style={styles.headerCopy}>
            <Text style={[styles.greetingLine, { color: p.ink3 }]} numberOfLines={1}>
              {getGreeting()}, <Text style={[styles.greetingName, { color: p.ink }]}>{firstName}</Text>
            </Text>
          </View>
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
        </Animated.View>

        {/* ── 2 · The page: the day's verse on its actual Bible page, lifted
             on the breathing bloom. The label and action live on the parchment
             so the sheet itself carries nothing but print. ── */}
        <Animated.View style={[styles.plateZone, plateStyle]}>
          <View style={styles.plateEyebrowRow}>
            <Animated.View style={[styles.breathMark, { backgroundColor: p.breathMark }, breathMarkStyle]} />
            <Text style={[styles.plateEyebrow, { color: p.gilt }]}>VERSE OF THE DAY</Text>
          </View>
          <View>
          {/* The breath — a warm bloom that swells and recedes behind the page.
              Inset so its colored body hides under the opaque sheet and only
              the soft halo escapes around the edges. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.plateGlow,
              { backgroundColor: p.glowFill, shadowColor: p.glow },
              glowStyle,
            ]}
          />
          <View style={[styles.plateAmbient, { shadowColor: p.shadow, shadowOpacity: p.plateAmbient }]}>
            <View style={[styles.plateKey, { shadowColor: p.shadowDeep, shadowOpacity: p.plateKey }]}>
              <View style={[styles.plateContact, { shadowColor: p.shadowDeep, shadowOpacity: p.plateContact }]}>
                <Pressable
                  onPress={openVerse}
                  onPressIn={() => { press.value = withTiming(1, { duration: 120 }); }}
                  onPressOut={() => { press.value = withTiming(0, { duration: 220 }); }}
                >
                  <View style={[styles.page, { backgroundColor: reader.background }]}>
                    {/* The reader's header: book + chapter, translation pill,
                        hairline rule — the Bible tab in miniature. */}
                    <View style={styles.readerHeader}>
                      <Text style={[styles.readerBookName, { color: reader.text }]} numberOfLines={1}>
                        {pageTitle}
                      </Text>
                      <View style={[styles.readerBadge, { backgroundColor: reader.accentSubtle }]}>
                        <Text style={[styles.readerBadgeText, { color: reader.accent }]}>KJV</Text>
                      </View>
                    </View>
                    <View style={[styles.readerHeaderRule, { backgroundColor: reader.tabBarBorder }]} />
                    {/* The passage, set like print. It clips at a fixed height
                        and dissolves into the paper — the page keeps going past
                        what the screen shows. */}
                    <View style={styles.readerPassage}>
                      {pageExcerpt.map(v =>
                        v.verse <= verse.verse ? (
                          <ReaderVerse
                            key={v.verse}
                            num={v.verse}
                            text={v.text}
                            highlighted={v.verse === verse.verse}
                            colors={reader}
                          />
                        ) : null,
                      )}
                      {pageExcerpt.some(v => v.verse > verse.verse) && (
                        <View style={styles.readerTrail}>
                          {pageExcerpt.map(v =>
                            v.verse > verse.verse ? (
                              <ReaderVerse
                                key={v.verse}
                                num={v.verse}
                                text={v.text}
                                highlighted={false}
                                colors={reader}
                              />
                            ) : null,
                          )}
                          <LinearGradient colors={p.readerFade} style={styles.readerTrailFade} pointerEvents="none" />
                        </View>
                      )}
                    </View>
                  </View>
                </Pressable>
              </View>
            </View>
          </View>
          </View>
          <Pressable onPress={openVerse} hitSlop={8} style={styles.plateFoot}>
            <Text style={[styles.plateAction, { color: p.plateAction }]}>Read {verse.ref} in context &rarr;</Text>
          </Pressable>
        </Animated.View>

        {/* ── 3 · Prayer for right now: the reader names what's on their heart
             and a short, prayable prayer is written back into the card. ── */}
        <Animated.View style={[styles.cardZone, cardStyle]}>
          <View style={[styles.cardShadow, { shadowColor: p.shadow }]}>
            <View style={[styles.card, { backgroundColor: p.card }]}>
              <View style={styles.cardEyebrowRow}>
                <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
                <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>PRAYER FOR RIGHT NOW</Text>
              </View>

              {prayer ? (
                // The written prayer, with a way to start another.
                <View>
                  <Text style={[styles.prayerText, { color: p.ink2 }]}>{prayer}</Text>
                  <View style={[styles.cardRule, { backgroundColor: p.divider }]} />
                  <Pressable onPress={newPrayer} hitSlop={8} style={styles.prayerAgain}>
                    <Text style={[styles.prayerAgainText, { color: p.accent }]}>Pray for something else</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View style={styles.cardFieldRow}>
                    <View style={styles.cardFieldCol}>
                      <TextInput
                        value={checkIn}
                        onChangeText={setCheckIn}
                        placeholder="What’s on your heart?"
                        placeholderTextColor={p.placeholder}
                        selectionColor={p.accent}
                        returnKeyType="go"
                        editable={!prayerLoading}
                        onSubmitEditing={prayForThis}
                        style={[styles.cardInput, { color: p.cardInk }]}
                      />
                      {/* The rule hugs the input and arms terracotta once written. */}
                      <View style={[styles.cardRule, { backgroundColor: checkIn.trim() ? p.accent : p.divider }]} />
                    </View>
                    {/* The send fills solid terracotta once something is written. */}
                    <Pressable
                      onPress={prayForThis}
                      hitSlop={8}
                      disabled={prayerLoading || !checkIn.trim()}
                      style={({ pressed }) => [
                        styles.cardSend,
                        {
                          backgroundColor: checkIn.trim() ? p.accent : p.accentTint,
                          borderColor: p.accentBorder,
                          opacity: pressed ? 0.6 : 1,
                        },
                      ]}
                    >
                      {prayerLoading ? (
                        <ActivityIndicator size="small" color={checkIn.trim() ? p.onAccent : p.accent} />
                      ) : (
                        <Text style={[styles.cardSendArrow, { color: checkIn.trim() ? p.onAccent : p.accent }]}>&rarr;</Text>
                      )}
                    </Pressable>
                  </View>
                  {prayerError && <Text style={[styles.prayerError, { color: p.accent }]}>{prayerError}</Text>}
                </>
              )}
            </View>
            <View style={[styles.cardBorder, { borderColor: p.cardBorder }]} pointerEvents="none" />
          </View>
        </Animated.View>

        {/* ── 4 · Continue reading: same card anatomy as the reflection card —
             tick eyebrow, then the place to resume ── */}
        <Animated.View style={rowStyle}>
          <Pressable
            onPress={openContinue}
            style={({ pressed }) => [
              styles.continueRow,
              {
                backgroundColor: pressed ? p.rowFillPressed : p.rowFill,
                borderColor: p.cardBorder,
                shadowColor: p.shadow,
              },
            ]}
          >
            <View style={styles.cardEyebrowRow}>
              <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
              <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>CONTINUE READING</Text>
            </View>
            <View style={styles.continueMain}>
              <View style={styles.continueCopy}>
                <Text style={[styles.continueTitle, { color: p.ink }]}>
                  {book.name}, chapter {lastRead.chapter}
                </Text>
              </View>
              <Text style={[styles.continueChevron, { color: p.ink4 }]}>&rsaquo;</Text>
            </View>
            {/* Minimal progress through the book. */}
            <View style={styles.continueProgress}>
              <View style={[styles.continueTrack, { backgroundColor: p.divider }]}>
                <View style={[styles.continueFill, { backgroundColor: p.accent, width: `${progressPct}%` }]} />
              </View>
              <Text style={[styles.continueProgressLabel, { color: p.ink4 }]}>
                {lastRead.chapter} / {book.chapters}
              </Text>
            </View>
          </Pressable>
        </Animated.View>

        {/* ── 5 · Worth returning to: a saved highlight resurfaced, with a
             simple devotional generated on it. ── */}
        {returnVerse && (
          <Animated.View style={[styles.threadZone, threadStyle]}>
            <View style={[styles.threadCard, { backgroundColor: p.rowFill, borderColor: p.cardBorder, shadowColor: p.shadow }]}>
              <View style={styles.cardEyebrowRow}>
                <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
                <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>FROM YOUR HIGHLIGHTS</Text>
              </View>
              <Text style={[styles.threadQuote, { color: p.ink2 }]}>&ldquo;{returnQuote}&rdquo;</Text>
              <Text style={[styles.threadAttr, { color: p.ink4 }]}>
                {`${returnVerse.bookName} ${returnVerse.chapter}:${returnVerse.verse}${returnVerse.verseEnd && returnVerse.verseEnd > returnVerse.verse ? `-${returnVerse.verseEnd}` : ''}`.toUpperCase()}
              </Text>

              {devotional ? (
                <>
                  <View style={[styles.threadDivider, { backgroundColor: p.divider }]} />
                  <Text style={[styles.devotionalText, { color: p.ink2 }]}>{devotional}</Text>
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
                      <ActivityIndicator size="small" color={p.accent} />
                    ) : (
                      <>
                        <Text style={[styles.threadCtaText, { color: p.accent }]}>Reflect on this</Text>
                        <Text style={[styles.threadCtaArrow, { color: p.accent }]}>&rarr;</Text>
                      </>
                    )}
                  </Pressable>
                  {devotionalError && <Text style={[styles.prayerError, { color: p.accent }]}>{devotionalError}</Text>}
                </>
              )}
            </View>
          </Animated.View>
        )}
      </ScrollView>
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

  // 2 · The reader excerpt — wider than the 24pt column on purpose, with the
  // screen's entire depth budget: ambient + key + tight contact, all warm.
  plateZone: {
    marginTop: 24,
    marginHorizontal: 16,
  },
  plateAmbient: {
    borderRadius: 20,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
  },
  plateKey: {
    borderRadius: 20,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  plateContact: {
    borderRadius: 20,
    shadowRadius: 2.5,
    shadowOffset: { width: 0, height: 1 },
  },
  page: {
    borderRadius: 20,
    overflow: 'hidden',
    paddingTop: 16,
    paddingBottom: 18,
  },
  // The breathing bloom. Its colored body sits just inside the plate footprint
  // (hidden behind the opaque plate), and a large soft shadow pools the halo
  // OUT past every edge — biased downward so it reads as warm light gathering
  // under and around the plate, like a lamp. This is the part you actually see.
  plateGlow: {
    position: 'absolute',
    top: 22,
    left: 22,
    right: 22,
    bottom: 22,
    borderRadius: 60,
    shadowOpacity: 1,
    shadowRadius: 60,
    // Centered — the bloom radiates evenly on every side, an aura around the
    // plate rather than a drop shadow pooled beneath it.
    shadowOffset: { width: 0, height: 0 },
  },
  plateEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingLeft: 3,
    marginBottom: 14,
  },
  breathMark: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  // Centered tracked caps carry a trailing letterspace that drags the ink left
  // of true center — paddingLeft re-centers the glyphs optically.
  plateEyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 3,
  },
  // The reader in miniature — header, hairline, then verse blocks set exactly
  // like bible.tsx's passage (scaled type, same anatomy).
  readerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  readerBookName: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'Newsreader_600SemiBold',
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  readerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  readerBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  readerHeaderRule: {
    height: StyleSheet.hairlineWidth,
  },
  readerPassage: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  readerVerse: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: READER_FONT_SIZE,
    lineHeight: READER_LINE_HEIGHT,
    marginBottom: 8,
  },
  readerVerseNum: {
    fontFamily: 'Newsreader_600SemiBold',
    fontSize: 10,
    lineHeight: READER_LINE_HEIGHT,
  },
  // Verses after the day's verse run into a clipped window with a fade — the
  // chapter keeps going below the card.
  readerTrail: {
    height: 76,
    overflow: 'hidden',
  },
  readerTrailFade: {
    ...StyleSheet.absoluteFillObject,
  },
  plateFoot: {
    alignItems: 'center',
    marginTop: 13,
  },
  plateAction: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14.5,
    lineHeight: 20,
  },

  // 3 · The reply card
  cardZone: {
    marginTop: 24,
    marginHorizontal: 24,
  },
  cardShadow: {
    borderRadius: 18,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  card: {
    borderRadius: 18,
    overflow: 'hidden',
    paddingHorizontal: 20,
    paddingTop: 17,
    paddingBottom: 17,
  },
  cardBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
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
  cardFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
  },
  cardFieldCol: {
    flex: 1,
  },
  cardInput: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 19,
    lineHeight: 26,
    paddingVertical: 0,
  },
  cardSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardSendArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18,
    includeFontPadding: false,
    marginTop: -1,
  },
  cardRule: {
    height: 1,
    marginTop: 9,
  },
  prayerText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 18.5,
    lineHeight: 29,
    marginTop: 14,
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

  // 4 · Continue reading — the only translucent row on the screen
  continueRow: {
    marginTop: 24,
    marginHorizontal: 24,
    paddingHorizontal: 20,
    paddingTop: 17,
    paddingBottom: 17,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  continueMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 12,
  },
  continueCopy: {
    flex: 1,
  },
  continueTitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19,
    lineHeight: 24,
    includeFontPadding: false,
  },
  continueChevron: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 22,
    includeFontPadding: false,
    marginRight: 2,
  },
  continueProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  continueTrack: {
    flex: 1,
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  continueFill: {
    height: 3,
    borderRadius: 1.5,
  },
  continueProgressLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },

  // 5 · Still with you — same card family as the reflection / continue cards
  threadZone: {
    marginTop: 24,
    marginHorizontal: 24,
  },
  threadCard: {
    paddingHorizontal: 20,
    paddingTop: 17,
    paddingBottom: 17,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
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
});
