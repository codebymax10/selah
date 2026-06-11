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

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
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
    rule: 'rgba(120, 92, 60, 0.13)',
    cardFill: 'rgba(255, 251, 244, 0.50)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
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
    rule: 'rgba(255, 255, 255, 0.10)',
    cardFill: 'rgba(255, 255, 255, 0.04)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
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

  const now = new Date();
  const dateline = `${DAY_NAMES[now.getDay()]} · ${MONTH_NAMES[now.getMonth()]} ${now.getDate()}`.toUpperCase();
  const greeting = getGreeting();
  const firstName = profile?.name?.split(' ')[0] ?? '';
  const verse = DAILY_VERSES[dayOfYear(now) % DAILY_VERSES.length];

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
  const a3 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(60, withTiming(1, EASE));
    a1.value = withDelay(220, withTiming(1, EASE));
    a2.value = withDelay(400, withTiming(1, EASE));
    a3.value = withDelay(540, withTiming(1, EASE));
  }, [a0, a1, a2, a3]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 14 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 14 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 14 }] }));

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    }, []),
  );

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

  function setLastReadAndGo(bookId: string, chapter: number) {
    setLastRead({ bookId, chapter });
    router.navigate('/(tabs)/bible');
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 26, paddingBottom: insets.bottom + 118 },
        ]}
      >
        {/* Masthead + greeting */}
        <Animated.View style={[styles.center, s0]}>
          <View style={styles.masthead}>
            <View style={[styles.mastheadRule, { backgroundColor: p.accent }]} />
            <Text style={[styles.mastheadWord, { color: p.ink3 }]}>SELAH</Text>
            <View style={[styles.mastheadRule, { backgroundColor: p.accent }]} />
          </View>
          <Text style={[styles.dateline, { color: p.ink4 }]}>{dateline}</Text>
          <Text style={[styles.greeting, { color: p.ink }]}>
            {greeting},{'\n'}
            <Text style={styles.greetingEm}>{firstName || 'friend'}</Text>.
          </Text>
        </Animated.View>

        {/* Verse of the day — pull-quote hero */}
        <Animated.View style={[styles.center, styles.verseBlock, s1]}>
          <View style={styles.sectionLabelRow}>
            <View style={[styles.sectionTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.sectionLabel, { color: p.ink4 }]}>TODAY’S VERSE</Text>
          </View>
          <Pressable onPress={openVerseOfDay} style={({ pressed }) => [styles.center, { opacity: pressed ? 0.7 : 1 }]}>
            <Text style={[styles.verseText, { color: p.ink }]}>“{verse.text}”</Text>
            <Text style={[styles.verseRef, { color: p.accent }]}>{verse.ref.toUpperCase()}</Text>
            <View style={styles.verseLinkRow}>
              <Text style={[styles.verseLink, { color: p.ink3 }]}>Read in context</Text>
              <Text style={[styles.verseLinkArrow, { color: p.ink3 }]}>→</Text>
            </View>
          </Pressable>
        </Animated.View>

        {/* Continue reading + Ask */}
        <Animated.View style={[styles.cardsBlock, s2]}>
          <View style={[styles.sectionLabelRow, styles.sectionLabelLeft]}>
            <View style={[styles.sectionTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.sectionLabel, { color: p.ink4 }]}>YOUR READING</Text>
          </View>
          <Pressable
            onPress={openContinueReading}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: p.cardFill, borderColor: p.cardBorder, shadowColor: p.shadow, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                {book.name} {lastRead.chapter}
              </Text>
              <Text style={[styles.cardDetail, { color: p.ink3 }]}>
                Pick up at chapter {lastRead.chapter} of {book.chapters}
              </Text>
            </View>
            <Text style={[styles.cardArrow, { color: p.accent }]}>→</Text>
          </Pressable>

          <Pressable
            onPress={openAsk}
            style={({ pressed }) => [
              styles.card,
              styles.cardSpaced,
              { backgroundColor: p.cardFill, borderColor: p.cardBorder, shadowColor: p.shadow, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>Ask Selah</Text>
              <Text style={[styles.cardDetail, { color: p.ink3 }]}>
                Bring an honest question — a verse, a doubt, or what you’re carrying.
              </Text>
            </View>
            <Text style={[styles.cardArrow, { color: p.accent }]}>→</Text>
          </Pressable>
        </Animated.View>

        {/* Latest saved verse */}
        {latestSaved && (
          <Animated.View style={s3}>
            <View style={[styles.sectionLabelRow, styles.sectionLabelLeft, styles.librarySection]}>
              <View style={[styles.sectionTick, { backgroundColor: p.accent }]} />
              <Text style={[styles.sectionLabel, { color: p.ink4 }]}>FROM YOUR LIBRARY</Text>
            </View>
            <Pressable
              onPress={openLatestSaved}
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: p.cardFill, borderColor: p.cardBorder, shadowColor: p.shadow, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={styles.cardCopy}>
                <Text style={[styles.libraryQuote, { color: p.ink2 }]} numberOfLines={3}>
                  “{latestSaved.verseText.trim()}”
                </Text>
                <Text style={[styles.libraryRef, { color: p.ink4 }]}>
                  {`${latestSaved.bookName} ${latestSaved.chapter}:${latestSaved.verse}`.toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.cardArrow, { color: p.accent }]}>→</Text>
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 28,
  },
  center: {
    alignItems: 'center',
  },

  // Masthead + greeting
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  mastheadRule: {
    width: 22,
    height: 1,
  },
  mastheadWord: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 12,
    letterSpacing: 4.5,
  },
  dateline: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.4,
    marginTop: 14,
  },
  greeting: {
    fontFamily: 'Newsreader_300Light',
    textAlign: 'center',
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: -0.8,
    includeFontPadding: false,
    marginTop: 30,
  },
  greetingEm: {
    fontFamily: 'Newsreader_300Light_Italic',
  },

  // Section labels
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  sectionLabelLeft: {
    justifyContent: 'flex-start',
  },
  sectionTick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  sectionLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.2,
  },

  // Verse hero
  verseBlock: {
    marginTop: 46,
  },
  verseText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 27,
    lineHeight: 38,
    letterSpacing: -0.2,
    textAlign: 'center',
    marginTop: 20,
    maxWidth: 330,
    includeFontPadding: false,
  },
  verseRef: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 2.4,
    marginTop: 18,
  },
  verseLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 16,
  },
  verseLink: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.1,
  },
  verseLinkArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 14,
    includeFontPadding: false,
  },

  // Cards
  cardsBlock: {
    marginTop: 48,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 17,
    paddingHorizontal: 19,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
    marginTop: 14,
  },
  cardSpaced: {
    marginTop: 10,
  },
  cardCopy: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: 0.1,
  },
  cardDetail: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: 0.05,
    marginTop: 4,
  },
  cardArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19,
    includeFontPadding: false,
    marginLeft: 4,
  },

  // Library teaser
  librarySection: {
    marginTop: 34,
  },
  libraryQuote: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 16.5,
    lineHeight: 24,
    letterSpacing: 0.05,
  },
  libraryRef: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 9,
  },
});
