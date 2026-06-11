import { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useStreak } from '@/lib/useStreak';
import { setVerseTarget } from '@/lib/verseTarget';
import { setAskPrefill } from '@/lib/askPrefill';
import LiquidGlassView, { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = Easing.out(Easing.cubic);

// ─────────────────────────────────────────────────────────────────────────────
// Daily verse — curated rotation (KJV, public domain), chosen by day of the
// year so it changes at midnight and renders instantly offline. Words wrapped
// in ~tildes~ are set in italic — one emphasized word per verse, curated, never
// guessed.
// ─────────────────────────────────────────────────────────────────────────────
type DailyVerse = {
  text: string;
  ref: string;
  bookId: string;
  chapter: number;
  verse: number;
};

const DAILY_VERSES: DailyVerse[] = [
  { text: 'Be ~still~, and know that I am God.', ref: 'Psalm 46:10', bookId: 'psalms', chapter: 46, verse: 10 },
  { text: 'The LORD is my ~shepherd~; I shall not want.', ref: 'Psalm 23:1', bookId: 'psalms', chapter: 23, verse: 1 },
  { text: 'Trust in the LORD with all thine ~heart~; and lean not unto thine own understanding.', ref: 'Proverbs 3:5', bookId: 'proverbs', chapter: 3, verse: 5 },
  { text: 'Come unto me, all ye that labour and are heavy laden, and I will give you ~rest~.', ref: 'Matthew 11:28', bookId: 'matthew', chapter: 11, verse: 28 },
  { text: 'Thy word is a ~lamp~ unto my feet, and a light unto my path.', ref: 'Psalm 119:105', bookId: 'psalms', chapter: 119, verse: 105 },
  { text: 'Fear thou not; for I am ~with thee~: be not dismayed; for I am thy God.', ref: 'Isaiah 41:10', bookId: 'isaiah', chapter: 41, verse: 10 },
  { text: 'They are new every ~morning~: great is thy faithfulness.', ref: 'Lamentations 3:23', bookId: 'lamentations', chapter: 3, verse: 23 },
  { text: 'The LORD is my ~light~ and my salvation; whom shall I fear?', ref: 'Psalm 27:1', bookId: 'psalms', chapter: 27, verse: 1 },
  { text: '~Peace~ I leave with you, my peace I give unto you: not as the world giveth, give I unto you.', ref: 'John 14:27', bookId: 'john', chapter: 14, verse: 27 },
  { text: 'But they that ~wait~ upon the LORD shall renew their strength; they shall mount up with wings as eagles.', ref: 'Isaiah 40:31', bookId: 'isaiah', chapter: 40, verse: 31 },
  { text: 'O ~taste and see~ that the LORD is good: blessed is the man that trusteth in him.', ref: 'Psalm 34:8', bookId: 'psalms', chapter: 34, verse: 8 },
  { text: 'But seek ye ~first~ the kingdom of God, and his righteousness; and all these things shall be added unto you.', ref: 'Matthew 6:33', bookId: 'matthew', chapter: 6, verse: 33 },
  { text: 'I will lift up mine eyes unto the ~hills~, from whence cometh my help.', ref: 'Psalm 121:1', bookId: 'psalms', chapter: 121, verse: 1 },
  { text: 'For we walk by ~faith~, not by sight.', ref: '2 Corinthians 5:7', bookId: '2+corinthians', chapter: 5, verse: 7 },
  { text: '~Delight~ thyself also in the LORD; and he shall give thee the desires of thine heart.', ref: 'Psalm 37:4', bookId: 'psalms', chapter: 37, verse: 4 },
  { text: 'I am the ~light~ of the world: he that followeth me shall not walk in darkness, but shall have the light of life.', ref: 'John 8:12', bookId: 'john', chapter: 8, verse: 12 },
  { text: 'And the ~peace~ of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.', ref: 'Philippians 4:7', bookId: 'philippians', chapter: 4, verse: 7 },
  { text: 'Be strong and of a good ~courage~; be not afraid: for the LORD thy God is with thee whithersoever thou goest.', ref: 'Joshua 1:9', bookId: 'joshua', chapter: 1, verse: 9 },
  { text: 'And we know that all things work together for ~good~ to them that love God.', ref: 'Romans 8:28', bookId: 'romans', chapter: 8, verse: 28 },
  { text: 'The LORD thy God in the midst of thee is ~mighty~; he will save, he will rejoice over thee with joy.', ref: 'Zephaniah 3:17', bookId: 'zephaniah', chapter: 3, verse: 17 },
  { text: 'This is the ~day~ which the LORD hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24', bookId: 'psalms', chapter: 118, verse: 24 },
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

// The skylight follows the hour — pale gold morning, neutral noon, ember
// evening — so the room's light matches the greeting word.
function skylight(scheme: 'light' | 'dark'): [string, string, string] {
  const h = new Date().getHours();
  const period = h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'midday' : 'evening';
  if (scheme === 'dark') {
    const ember = { morning: '226, 156, 96', midday: '206, 123, 69', evening: '198, 108, 52' }[period];
    return [`rgba(${ember}, 0.16)`, `rgba(${ember}, 0.06)`, `rgba(${ember}, 0)`];
  }
  const gold = { morning: '222, 170, 96', midday: '214, 148, 84', evening: '206, 118, 60' }[period];
  return [`rgba(${gold}, 0.30)`, `rgba(${gold}, 0.10)`, `rgba(${gold}, 0)`];
}

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.32)',
    // light pool behind the altar card
    haloA: { fill: 'rgba(231, 175, 110, 0.06)', edge: '#E8A862' },
    haloB: { fill: 'rgba(236, 186, 120, 0.08)', edge: '#ECBA78' },
    haloC: { fill: 'rgba(244, 205, 142, 0.11)', edge: '#F4CD8E' },
    breath: 'rgba(238, 192, 124, 0.08)',
    // the lit paper surface
    paper: ['#FFFCF5', '#FAF3E6', '#F4EAD8'] as [string, string, string],
    vignette: 'rgba(58, 39, 22, 0.05)',
    pool: 'rgba(255, 237, 205, 0.55)',
    specular: 'rgba(255, 255, 255, 0.95)',
    paperBorder: 'rgba(74, 52, 32, 0.12)',
    cardShadow: '#3A2716',
    ambientShadow: 0.10,
    keyShadow: 0.14,
    contact: 'rgba(58, 39, 22, 0.10)',
    contactShadow: 0.45,
    // inks on the lit page
    pageEyebrow: '#8A6F4F',
    pageInk: '#33241A',
    pageRef: '#B5622E',
    pageAction: '#83715F',
    // inks in the room
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    onAccent: '#FBF6EE',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    cardFill: 'rgba(255, 251, 244, 0.50)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    glassTint: 'rgba(255, 250, 242, 0.35)',
    glassBorder: 'rgba(74, 52, 32, 0.10)',
    glassUnderlay: 'rgba(255, 251, 244, 0.55)',
  },
  dark: {
    bg: '#0A0B0D',
    overlay: 'transparent',
    haloA: { fill: 'rgba(206, 123, 69, 0.06)', edge: '#CE7B45' },
    haloB: { fill: 'rgba(206, 123, 69, 0.09)', edge: '#CE7B45' },
    haloC: { fill: 'rgba(216, 140, 84, 0.12)', edge: '#D88C54' },
    breath: 'rgba(206, 123, 69, 0.08)',
    // the page stays lit while the room goes dark — candlelit parchment
    paper: ['#F3E9D7', '#E9DCC4', '#DCCBAF'] as [string, string, string],
    vignette: 'rgba(46, 33, 21, 0.08)',
    pool: 'rgba(255, 236, 200, 0.40)',
    specular: 'rgba(255, 244, 220, 0.90)',
    paperBorder: 'rgba(58, 40, 24, 0.35)',
    cardShadow: '#000000',
    ambientShadow: 0.45,
    keyShadow: 0.55,
    contact: 'rgba(0, 0, 0, 0.30)',
    contactShadow: 0.6,
    pageEyebrow: '#7A6248',
    pageInk: '#2E2115',
    pageRef: '#A4571F',
    pageAction: '#6E5B44',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    onAccent: '#23170C',
    accentTint: 'rgba(206, 123, 69, 0.13)',
    cardFill: 'rgba(255, 255, 255, 0.04)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    glassTint: 'rgba(20, 18, 16, 0.35)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    glassUnderlay: 'rgba(30, 27, 24, 0.55)',
  },
} as const;

// The light-up choreography plays on cold open only — replaying it on every
// tab return reads as jank rather than ceremony.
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

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';
  const day = dayOfYear(new Date());
  const verse = DAILY_VERSES[day % DAILY_VERSES.length];
  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  const skylightColors = useMemo(() => skylight(scheme), [scheme]);

  const activityTimestamps = useMemo(
    () => [...highlights, ...notes, ...reflections, ...insights].map(item => item.savedAt),
    [highlights, notes, reflections, insights],
  );
  const streak = useStreak(activityTimestamps);

  // The thread: the most recent saved verse, plus the places (book + chapter)
  // the reader keeps returning to. Hidden entirely for brand-new users.
  const latestSave = useMemo(() => {
    const saves = [...highlights, ...notes];
    if (saves.length === 0) return null;
    return saves.reduce((a, b) => (b.savedAt > a.savedAt ? b : a));
  }, [highlights, notes]);

  // Pre-truncate the quote so the attribution never gets cut mid-word.
  const threadQuote = useMemo(() => {
    if (!latestSave) return '';
    const t = latestSave.verseText.trim().replace(/\s+/g, ' ');
    return t.length > 72 ? `${t.slice(0, 72).trimEnd()}…` : t;
  }, [latestSave]);

  const places = useMemo(() => {
    const spots = [
      ...highlights.map(h => ({ bookId: h.bookId, bookName: h.bookName, chapter: h.chapter, verse: h.verse as number | undefined, savedAt: h.savedAt })),
      ...notes.map(n => ({ bookId: n.bookId, bookName: n.bookName, chapter: n.chapter, verse: n.verse as number | undefined, savedAt: n.savedAt })),
      ...reflections.map(r => ({ bookId: r.bookId, bookName: r.bookName, chapter: r.chapter, verse: undefined as number | undefined, savedAt: r.savedAt })),
    ].sort((a, b) => b.savedAt - a.savedAt);
    const seen = new Set<string>();
    const out: typeof spots = [];
    for (const s of spots) {
      const key = `${s.bookId}:${s.chapter}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length === 3) break;
    }
    return out;
  }, [highlights, notes, reflections]);

  // Long passages drop a type size so the page never reflows awkwardly, and
  // break at the verse's first colon — the KJV caesura — for a balanced rag.
  const plainText = verse.text.replace(/~/g, '');
  const longVerse = plainText.length > 90;
  const verseParts = useMemo(() => {
    const display = longVerse ? verse.text.replace(': ', ':\n') : verse.text;
    return display.split('~');
  }, [verse.text, longVerse]);

  // ── Entrance choreography ──────────────────────────────────────────────────
  const initial = entrancePlayed ? 1 : 0;
  const rig = useSharedValue(initial);
  const a0 = useSharedValue(initial); // header
  const a1 = useSharedValue(initial); // verse card + halos
  const a2 = useSharedValue(initial); // check-in + CTA
  const a3 = useSharedValue(initial); // continue + thread
  const breath = useSharedValue(0);
  const press = useSharedValue(0);

  useEffect(() => {
    if (!entrancePlayed) {
      entrancePlayed = true;
      rig.value = withTiming(1, { duration: 900, easing: EASE });
      a0.value = withDelay(80, withTiming(1, { duration: 600, easing: EASE }));
      a1.value = withDelay(180, withTiming(1, { duration: 760, easing: EASE }));
      a2.value = withDelay(380, withTiming(1, { duration: 600, easing: EASE }));
      a3.value = withDelay(500, withTiming(1, { duration: 600, easing: EASE }));
    }
    // Candle-breath shimmer — barely perceptible, runs forever.
    breath.value = withRepeat(
      withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [rig, a0, a1, a2, a3, breath]);

  const rigStyle = useAnimatedStyle(() => ({ opacity: rig.value }));
  const headerStyle = useAnimatedStyle(() => ({
    opacity: a0.value,
    transform: [{ translateY: (1 - a0.value) * 8 }],
  }));
  const altarStyle = useAnimatedStyle(() => ({
    opacity: a1.value,
    transform: [
      { translateY: (1 - a1.value) * 16 },
      { scale: 0.97 + a1.value * 0.03 - press.value * 0.02 },
    ],
  }));
  const haloStyle = useAnimatedStyle(() => ({ opacity: a1.value }));
  const breathStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + breath.value * 0.45,
    transform: [{ scale: 1 + breath.value * 0.04 }],
  }));
  const specularStyle = useAnimatedStyle(() => ({ opacity: 0.85 + breath.value * 0.15 }));
  const actStyle = useAnimatedStyle(() => ({
    opacity: a2.value,
    transform: [{ translateY: (1 - a2.value) * 10 }],
  }));
  const foldStyle = useAnimatedStyle(() => ({
    opacity: a3.value,
    transform: [{ translateY: (1 - a3.value) * 10 }],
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

  function beginReflection() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const heart = checkIn.trim();
    setAskPrefill(
      heart.length > 0
        ? heart
        : `Help me reflect on ${verse.ref} — "${plainText}"`,
    );
    setCheckIn('');
    router.navigate('/(tabs)/ask');
  }

  function openStats() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/account');
  }

  function openPlace(place: { bookId: string; chapter: number; verse?: number }) {
    Haptics.selectionAsync();
    if (place.verse != null) setVerseTarget(place.verse);
    setLastRead({ bookId: place.bookId, chapter: place.chapter });
    router.navigate('/(tabs)/bible');
  }

  const checkInRow = (
    <TextInput
      value={checkIn}
      onChangeText={setCheckIn}
      placeholder="What’s on your heart?"
      placeholderTextColor={p.ink4}
      selectionColor={p.accent}
      returnKeyType="done"
      onSubmitEditing={beginReflection}
      style={[styles.checkInInput, { color: p.ink }]}
    />
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: p.bg }]}
    >
      {/* ── The room: parchment base + skylight (never scrolls) ── */}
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
      <Animated.View style={[StyleSheet.absoluteFillObject, rigStyle]} pointerEvents="none">
        <LinearGradient colors={skylightColors} locations={[0, 0.45, 1]} style={styles.skylight} />
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 118 }]}
      >
        {/* ── Greeting + streak ── */}
        <Animated.View style={[styles.header, headerStyle]}>
          <View style={styles.headerCopy}>
            <Text style={[styles.greeting, { color: p.ink3 }]}>{getGreeting()},</Text>
            <Text style={[styles.name, { color: p.ink }]}>{firstName}</Text>
          </View>
          <Pressable
            onPress={openStats}
            hitSlop={8}
            style={({ pressed }) => [
              styles.streakPill,
              { backgroundColor: p.cardFill, borderColor: p.cardBorder, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.streakGlyph, { color: p.accent }]}>◆</Text>
            <Text style={[styles.streakCount, { color: p.ink2 }]}>{streak}</Text>
          </Pressable>
        </Animated.View>

        {/* ── Verse of the day: light pool + lit page ── */}
        <View style={styles.altarZone}>
          <Animated.View style={[styles.haloLayer, haloStyle]} pointerEvents="none">
            <View style={[styles.halo, haloSize(480), { backgroundColor: p.haloA.fill, shadowColor: p.haloA.edge }]} />
            <View style={[styles.halo, haloSize(360), { backgroundColor: p.haloB.fill, shadowColor: p.haloB.edge, shadowRadius: 50 }]} />
            <View style={[styles.halo, haloSize(260), { backgroundColor: p.haloC.fill, shadowColor: p.haloC.edge, shadowRadius: 40 }]} />
            <Animated.View
              style={[
                styles.halo,
                haloSize(300),
                { backgroundColor: p.breath, shadowColor: p.haloB.edge, shadowRadius: 44 },
                breathStyle,
              ]}
            />
          </Animated.View>

          <Animated.View style={altarStyle}>
            <View
              style={[
                styles.contact,
                { backgroundColor: p.contact, shadowColor: p.cardShadow, shadowOpacity: p.contactShadow },
              ]}
              pointerEvents="none"
            />
            <Pressable
              onPress={openVerse}
              onPressIn={() => { press.value = withTiming(1, { duration: 120 }); }}
              onPressOut={() => { press.value = withTiming(0, { duration: 220 }); }}
            >
              <View style={[styles.ambientShadow, { shadowColor: p.cardShadow, shadowOpacity: p.ambientShadow }]}>
                <View style={[styles.keyShadow, { shadowColor: p.cardShadow, shadowOpacity: p.keyShadow }]}>
                  <LinearGradient colors={p.paper} locations={[0, 0.55, 1]} style={styles.paper}>
                    <LinearGradient
                      colors={[p.vignette, 'transparent', 'transparent', p.vignette]}
                      locations={[0, 0.18, 0.82, 1]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFillObject}
                    />
                    <LinearGradient colors={[p.pool, 'transparent']} style={styles.paperPool} />
                    <Animated.View style={[styles.specularWrap, specularStyle]}>
                      <LinearGradient
                        colors={['transparent', p.specular, 'transparent']}
                        locations={[0.12, 0.5, 0.88]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={styles.specular}
                      />
                    </Animated.View>

                    <View style={styles.pageContent}>
                      <Text style={[styles.pageEyebrow, { color: p.pageEyebrow }]}>VERSE OF THE DAY</Text>
                      <Text
                        style={[
                          styles.pageVerse,
                          longVerse && styles.pageVerseLong,
                          { color: p.pageInk },
                        ]}
                      >
                        {verseParts.map((part, i) =>
                          i % 2 === 1 ? (
                            <Text key={i} style={styles.pageVerseEm}>{part}</Text>
                          ) : (
                            part
                          ),
                        )}
                      </Text>
                      <View style={styles.pageFoot}>
                        <Text style={[styles.pageRef, { color: p.pageRef }]}>{verse.ref.toUpperCase()}</Text>
                        <Text style={[styles.pageAction, { color: p.pageAction }]}>Read in context &rarr;</Text>
                      </View>
                    </View>
                  </LinearGradient>
                  <View style={[styles.paperBorder, { borderColor: p.paperBorder }]} pointerEvents="none" />
                </View>
              </View>
            </Pressable>
          </Animated.View>
        </View>

        {/* ── Check-in + today's reflection ── */}
        <Animated.View style={actStyle}>
          <View style={styles.checkInWrap}>
            <View
              style={[
                styles.checkInUnderlay,
                { backgroundColor: p.glassUnderlay, shadowColor: p.cardShadow },
              ]}
            />
            {Platform.OS === 'ios' ? (
              <LiquidGlassView
                cornerRadius={26}
                glassStyle="regular"
                tintColor={p.glassTint}
                interactive
                style={styles.checkInGlass}
              >
                {checkInRow}
              </LiquidGlassView>
            ) : (
              <View style={[styles.checkInGlass, { backgroundColor: p.glassUnderlay, borderRadius: 26 }]}>
                {checkInRow}
              </View>
            )}
            <View style={[styles.checkInBorder, { borderColor: p.glassBorder }]} pointerEvents="none" />
          </View>

          <Pressable
            onPress={beginReflection}
            style={({ pressed }) => [
              styles.cta,
              {
                backgroundColor: p.accent,
                shadowColor: p.accent,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Text style={[styles.ctaText, { color: p.onAccent }]}>Begin today&rsquo;s reflection</Text>
            <Text style={[styles.ctaArrow, { color: p.onAccent }]}>&rarr;</Text>
          </Pressable>
        </Animated.View>

        {/* ── Below the fold: continue + the thread ── */}
        <Animated.View style={foldStyle}>
          <Pressable
            onPress={openContinue}
            style={({ pressed }) => [
              styles.continueRow,
              { backgroundColor: p.cardFill, borderColor: p.cardBorder, shadowColor: p.cardShadow, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={[styles.continuePlate, { backgroundColor: p.accentTint }]}>
              <Text style={[styles.continuePlateText, { color: p.accent }]}>{lastRead.chapter}</Text>
            </View>
            <View style={styles.continueCopy}>
              <Text style={[styles.continueTitle, { color: p.ink }]}>
                {book.name}, chapter {lastRead.chapter}
              </Text>
              <Text style={[styles.continueSub, { color: p.ink3 }]}>Pick up where you left off</Text>
            </View>
            <Text style={[styles.continueChevron, { color: p.ink4 }]}>&rsaquo;</Text>
          </Pressable>

          {latestSave && (
            <View
              style={[
                styles.threadCard,
                { backgroundColor: p.cardFill, borderColor: p.cardBorder, shadowColor: p.cardShadow },
              ]}
            >
              <Text style={[styles.threadEyebrow, { color: p.ink4 }]}>A THREAD WE NOTICED</Text>
              <Text style={[styles.threadQuote, { color: p.ink2 }]}>
                &ldquo;{threadQuote}&rdquo; stayed with you — {latestSave.bookName}{' '}
                {latestSave.chapter}:{latestSave.verse}.
              </Text>
              {places.length > 0 && (
                <View style={styles.threadChips}>
                  {places.map(place => (
                    <Pressable
                      key={`${place.bookId}:${place.chapter}`}
                      onPress={() => openPlace(place)}
                      style={({ pressed }) => [
                        styles.threadChip,
                        { borderColor: p.cardBorder, backgroundColor: p.cardFill, opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Text style={[styles.threadChipText, { color: p.ink2 }]}>
                        {place.bookName} {place.chapter}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function haloSize(size: number) {
  return {
    width: size,
    height: size,
    borderRadius: size / 2,
    marginLeft: -size / 2,
    marginTop: -size / 2,
  };
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },

  // The room's light
  skylight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 420,
  },

  content: {
    paddingHorizontal: 26,
  },

  // Greeting + streak
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerCopy: {
    flex: 1,
  },
  greeting: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.2,
  },
  name: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.6,
    marginTop: 2,
    includeFontPadding: false,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  streakGlyph: {
    fontSize: 10,
    includeFontPadding: false,
  },
  streakCount: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    includeFontPadding: false,
  },

  // The altar
  altarZone: {
    marginTop: 26,
  },
  haloLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  halo: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    shadowOpacity: 1,
    shadowRadius: 60,
    shadowOffset: { width: 0, height: 0 },
  },
  contact: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    marginLeft: -120,
    width: 240,
    height: 12,
    borderRadius: 6,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
  },
  ambientShadow: {
    borderRadius: 28,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 18 },
  },
  keyShadow: {
    borderRadius: 28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  paper: {
    borderRadius: 28,
    overflow: 'hidden',
  },
  paperPool: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 90,
  },
  specularWrap: {
    position: 'absolute',
    top: 0.75,
    left: 0,
    right: 0,
  },
  specular: {
    height: 1.5,
  },
  paperBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pageContent: {
    paddingTop: 24,
    paddingHorizontal: 26,
    paddingBottom: 20,
    alignItems: 'center',
  },
  pageEyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 3,
  },
  pageVerse: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 26,
    lineHeight: 36,
    letterSpacing: -0.3,
    textAlign: 'center',
    marginTop: 14,
    maxWidth: 260,
    includeFontPadding: false,
  },
  pageVerseLong: {
    fontSize: 22,
    lineHeight: 30,
    maxWidth: 272,
  },
  pageVerseEm: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  pageFoot: {
    alignItems: 'center',
    marginTop: 16,
  },
  pageRef: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 2.6,
  },
  pageAction: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14.5,
    lineHeight: 20,
    marginTop: 10,
  },

  // Check-in
  checkInWrap: {
    marginTop: 24,
    height: 52,
  },
  checkInUnderlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 26,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  checkInGlass: {
    flex: 1,
    borderRadius: 26,
    overflow: 'hidden',
  },
  checkInBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
  },
  checkInInput: {
    flex: 1,
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 16,
    paddingHorizontal: 22,
    paddingVertical: 0,
  },

  // Primary CTA
  cta: {
    marginTop: 14,
    height: 54,
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  ctaText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 17.5,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  ctaArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    includeFontPadding: false,
  },

  // Continue reading
  continueRow: {
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  continuePlate: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continuePlateText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 17,
    includeFontPadding: false,
  },
  continueCopy: {
    flex: 1,
  },
  continueTitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18.5,
    lineHeight: 24,
    includeFontPadding: false,
  },
  continueSub: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13.5,
    lineHeight: 18,
    marginTop: 2,
  },
  continueChevron: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 24,
    includeFontPadding: false,
    marginRight: 4,
  },

  // The thread
  threadCard: {
    marginTop: 14,
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  threadEyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.4,
  },
  threadQuote: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 16,
    lineHeight: 23,
    marginTop: 10,
  },
  threadChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  threadChip: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadChipText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 13.5,
    includeFontPadding: false,
  },
});
