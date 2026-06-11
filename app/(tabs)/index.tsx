import { useCallback, useEffect, useMemo } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
  withTiming,
} from 'react-native-reanimated';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { setVerseTarget } from '@/lib/verseTarget';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = { duration: 620, easing: Easing.out(Easing.cubic) };

// ─────────────────────────────────────────────────────────────────────────────
// Daily verse — a curated rotation (KJV, public domain), chosen by day of the
// year so everyone sees the same verse on the same day and it changes at
// midnight. Text is bundled so the hero renders instantly, offline, no spinner.
// ─────────────────────────────────────────────────────────────────────────────
type DailyVerse = {
  text: string;
  ref: string;
  bookId: string;
  chapter: number;
  verse: number;
};

const DAILY_VERSES: DailyVerse[] = [
  { text: 'Be still, and know that I am God.', ref: 'Psalm 46:10', bookId: 'psalms', chapter: 46, verse: 10 },
  { text: 'The LORD is my shepherd; I shall not want.', ref: 'Psalm 23:1', bookId: 'psalms', chapter: 23, verse: 1 },
  { text: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.', ref: 'Proverbs 3:5', bookId: 'proverbs', chapter: 3, verse: 5 },
  { text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.', ref: 'Matthew 11:28', bookId: 'matthew', chapter: 11, verse: 28 },
  { text: 'Thy word is a lamp unto my feet, and a light unto my path.', ref: 'Psalm 119:105', bookId: 'psalms', chapter: 119, verse: 105 },
  { text: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God.', ref: 'Isaiah 41:10', bookId: 'isaiah', chapter: 41, verse: 10 },
  { text: 'They are new every morning: great is thy faithfulness.', ref: 'Lamentations 3:23', bookId: 'lamentations', chapter: 3, verse: 23 },
  { text: 'The LORD is my light and my salvation; whom shall I fear?', ref: 'Psalm 27:1', bookId: 'psalms', chapter: 27, verse: 1 },
  { text: 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you.', ref: 'John 14:27', bookId: 'john', chapter: 14, verse: 27 },
  { text: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles.', ref: 'Isaiah 40:31', bookId: 'isaiah', chapter: 40, verse: 31 },
  { text: 'O taste and see that the LORD is good: blessed is the man that trusteth in him.', ref: 'Psalm 34:8', bookId: 'psalms', chapter: 34, verse: 8 },
  { text: 'But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.', ref: 'Matthew 6:33', bookId: 'matthew', chapter: 6, verse: 33 },
  { text: 'I will lift up mine eyes unto the hills, from whence cometh my help.', ref: 'Psalm 121:1', bookId: 'psalms', chapter: 121, verse: 1 },
  { text: 'For we walk by faith, not by sight.', ref: '2 Corinthians 5:7', bookId: '2+corinthians', chapter: 5, verse: 7 },
  { text: 'Delight thyself also in the LORD; and he shall give thee the desires of thine heart.', ref: 'Psalm 37:4', bookId: 'psalms', chapter: 37, verse: 4 },
  { text: 'I am the light of the world: he that followeth me shall not walk in darkness, but shall have the light of life.', ref: 'John 8:12', bookId: 'john', chapter: 8, verse: 12 },
  { text: 'And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.', ref: 'Philippians 4:7', bookId: 'philippians', chapter: 4, verse: 7 },
  { text: 'Be strong and of a good courage; be not afraid: for the LORD thy God is with thee whithersoever thou goest.', ref: 'Joshua 1:9', bookId: 'joshua', chapter: 1, verse: 9 },
  { text: 'And we know that all things work together for good to them that love God.', ref: 'Romans 8:28', bookId: 'romans', chapter: 8, verse: 28 },
  { text: 'The LORD thy God in the midst of thee is mighty; he will save, he will rejoice over thee with joy.', ref: 'Zephaniah 3:17', bookId: 'zephaniah', chapter: 3, verse: 17 },
  { text: 'This is the day which the LORD hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24', bookId: 'psalms', chapter: 118, verse: 24 },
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

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.32)',
    glow: 'rgba(214, 148, 84, 0.26)',
    paperFill: 'rgba(255, 253, 248, 0.94)',
    paperBorder: 'rgba(74, 52, 32, 0.07)',
    slimFill: 'rgba(255, 251, 244, 0.58)',
    slimBorder: 'rgba(74, 52, 32, 0.09)',
    circleFill: 'rgba(181, 98, 46, 0.10)',
    rule: 'rgba(120, 92, 60, 0.13)',
    shadow: '#3A2716',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
  },
  dark: {
    bg: '#0A0B0D',
    overlay: 'transparent',
    glow: 'rgba(206, 123, 69, 0.13)',
    paperFill: 'rgba(255, 255, 255, 0.055)',
    paperBorder: 'rgba(255, 255, 255, 0.09)',
    slimFill: 'rgba(255, 255, 255, 0.035)',
    slimBorder: 'rgba(255, 255, 255, 0.08)',
    circleFill: 'rgba(206, 123, 69, 0.16)',
    rule: 'rgba(255, 255, 255, 0.10)',
    shadow: '#000000',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
  },
} as const;

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useOnboardingProfile();
  const [lastRead, setLastRead] = useLastRead();
  const { highlights, notes } = useLibrary();

  const greeting = getGreeting();
  const firstName = profile?.name?.split(' ')[0] ?? '';
  const verse = DAILY_VERSES[dayOfYear(new Date()) % DAILY_VERSES.length];

  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];

  // Most recently saved highlight or note, for the library teaser.
  const latestSaved = useMemo(() => {
    const all = [
      ...highlights.map(h => ({ kind: 'highlight' as const, ...h })),
      ...notes.map(n => ({ kind: 'note' as const, ...n })),
    ];
    if (all.length === 0) return null;
    return all.reduce((a, b) => (b.savedAt > a.savedAt ? b : a));
  }, [highlights, notes]);

  // Staggered entry
  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(60, withTiming(1, EASE));
    a1.value = withDelay(240, withTiming(1, EASE));
    a2.value = withDelay(460, withTiming(1, EASE));
  }, [a0, a1, a2]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 16 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 16 }] }));

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    }, []),
  );

  function setLastReadAndGo(bookId: string, chapter: number) {
    setLastRead({ bookId, chapter });
    router.navigate('/(tabs)/bible');
  }

  function openVerseOfDay() {
    Haptics.selectionAsync();
    setVerseTarget(verse.verse);
    setLastReadAndGo(verse.bookId, verse.chapter);
  }

  function openContinueReading() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/bible');
  }

  function openAsk() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/ask');
  }

  function openLatestSaved() {
    if (!latestSaved) return;
    Haptics.selectionAsync();
    setVerseTarget(latestSaved.verse);
    setLastReadAndGo(latestSaved.bookId, latestSaved.chapter);
  }

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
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
      {/* Warm light falling from the top — gives the page atmosphere */}
      <LinearGradient
        colors={[p.glow, 'rgba(214, 148, 84, 0)']}
        locations={[0, 1]}
        style={styles.glow}
        pointerEvents="none"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 118 },
        ]}
      >
        {/* Greeting */}
        <Animated.View style={s0}>
          <Text style={[styles.greeting, { color: p.ink }]}>
            {greeting},{'\n'}
            <Text style={styles.greetingEm}>{firstName || 'friend'}</Text>.
          </Text>
        </Animated.View>

        {/* Daily verse — an elevated paper card */}
        <Animated.View style={s1}>
          <Pressable
            onPress={openVerseOfDay}
            style={({ pressed }) => [
              styles.paper,
              {
                backgroundColor: p.paperFill,
                borderColor: p.paperBorder,
                shadowColor: p.shadow,
                transform: [{ scale: pressed ? 0.985 : 1 }],
              },
            ]}
          >
            <Text style={[styles.paperLabel, { color: p.ink4 }]}>TODAY’S VERSE</Text>
            <Text style={[styles.paperQuoteMark, { color: p.accent }]}>“</Text>
            <Text style={[styles.paperVerse, { color: p.ink }]}>{verse.text}</Text>
            <View style={[styles.paperRule, { backgroundColor: p.accent }]} />
            <View style={styles.paperFoot}>
              <Text style={[styles.paperRef, { color: p.accent }]}>{verse.ref.toUpperCase()}</Text>
              <View style={styles.paperLinkRow}>
                <Text style={[styles.paperLink, { color: p.ink3 }]}>Read in context</Text>
                <Text style={[styles.paperLinkArrow, { color: p.ink3 }]}>→</Text>
              </View>
            </View>
          </Pressable>
        </Animated.View>

        {/* Continue reading · Ask · latest saved */}
        <Animated.View style={s2}>
          <Pressable
            onPress={openContinueReading}
            style={({ pressed }) => [
              styles.slim,
              styles.slimFirst,
              { backgroundColor: p.slimFill, borderColor: p.slimBorder, shadowColor: p.shadow, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.slimCopy}>
              <Text style={[styles.slimLabel, { color: p.ink4 }]}>CONTINUE READING</Text>
              <Text style={[styles.slimTitle, { color: p.ink }]}>
                {book.name} {lastRead.chapter}
              </Text>
            </View>
            <View style={[styles.slimCircle, { backgroundColor: p.circleFill }]}>
              <Text style={[styles.slimArrow, { color: p.accent }]}>→</Text>
            </View>
          </Pressable>

          <Pressable
            onPress={openAsk}
            style={({ pressed }) => [
              styles.slim,
              { backgroundColor: p.slimFill, borderColor: p.slimBorder, shadowColor: p.shadow, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.slimCopy}>
              <Text style={[styles.slimLabel, { color: p.ink4 }]}>ASK SELAH</Text>
              <Text style={[styles.slimTitle, { color: p.ink }]}>Bring an honest question</Text>
            </View>
            <View style={[styles.slimCircle, { backgroundColor: p.circleFill }]}>
              <Text style={[styles.slimArrow, { color: p.accent }]}>→</Text>
            </View>
          </Pressable>

          {latestSaved && (
            <Pressable
              onPress={openLatestSaved}
              style={({ pressed }) => [
                styles.slim,
                { backgroundColor: p.slimFill, borderColor: p.slimBorder, shadowColor: p.shadow, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={styles.slimCopy}>
                <Text style={[styles.slimLabel, { color: p.ink4 }]}>FROM YOUR LIBRARY</Text>
                <Text style={[styles.slimQuote, { color: p.ink2 }]} numberOfLines={2}>
                  “{latestSaved.verseText.trim()}” — {latestSaved.bookName} {latestSaved.chapter}:{latestSaved.verse}
                </Text>
              </View>
              <View style={[styles.slimCircle, { backgroundColor: p.circleFill }]}>
                <Text style={[styles.slimArrow, { color: p.accent }]}>→</Text>
              </View>
            </Pressable>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  glow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 380,
  },
  content: {
    paddingHorizontal: 26,
  },

  // Greeting
  greeting: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -0.8,
    includeFontPadding: false,
  },
  greetingEm: {
    fontFamily: 'Newsreader_300Light_Italic',
  },

  // Paper card
  paper: {
    marginTop: 38,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 28,
    paddingTop: 26,
    paddingBottom: 26,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.14,
    shadowRadius: 32,
    elevation: 8,
  },
  paperLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.4,
  },
  paperQuoteMark: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 76,
    lineHeight: 76,
    marginTop: 10,
    marginBottom: -34,
    includeFontPadding: false,
  },
  paperVerse: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 26,
    lineHeight: 37,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  paperRule: {
    width: 34,
    height: 1.5,
    borderRadius: 1,
    marginTop: 22,
  },
  paperFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  paperRef: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 2.4,
  },
  paperLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paperLink: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14.5,
    letterSpacing: 0.1,
  },
  paperLinkArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 14,
    includeFontPadding: false,
  },

  // Slim cards
  slim: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 15,
    paddingHorizontal: 20,
    marginTop: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  slimFirst: {
    marginTop: 26,
  },
  slimCopy: {
    flex: 1,
  },
  slimLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 9.5,
    letterSpacing: 2.2,
  },
  slimTitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19.5,
    lineHeight: 26,
    letterSpacing: 0.1,
    marginTop: 4,
  },
  slimQuote: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15.5,
    lineHeight: 22,
    letterSpacing: 0.05,
    marginTop: 5,
  },
  slimCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slimArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    includeFontPadding: false,
  },
});
