import { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useColorScheme,
  Pressable,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/constants/Colors';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');

const DAILY_VERSES = [
  { text: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.', ref: 'John 3:16', theme: 'Grace' },
  { text: 'The Lord is my shepherd; I shall not want.', ref: 'Psalm 23:1', theme: 'Rest' },
  { text: 'I can do all things through Christ which strengtheneth me.', ref: 'Philippians 4:13', theme: 'Strength' },
  { text: 'Trust in the Lord with all thine heart; and lean not unto thine own understanding.', ref: 'Proverbs 3:5', theme: 'Trust' },
  { text: 'Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.', ref: 'Joshua 1:9', theme: 'Courage' },
  { text: 'And we know that all things work together for good to them that love God, to them who are called according to his purpose.', ref: 'Romans 8:28', theme: 'Purpose' },
  { text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.', ref: 'Matthew 11:28', theme: 'Peace' },
  { text: 'The Lord thy God in the midst of thee is mighty; he will save, he will rejoice over thee with joy.', ref: 'Zephaniah 3:17', theme: 'Joy' },
  { text: 'In every thing by prayer and supplication with thanksgiving let your requests be made known unto God.', ref: 'Philippians 4:6', theme: 'Prayer' },
  { text: 'They that wait upon the Lord shall renew their strength; they shall mount up with wings as eagles.', ref: 'Isaiah 40:31', theme: 'Renewal' },
  { text: 'Create in me a clean heart, O God; and renew a right spirit within me.', ref: 'Psalm 51:10', theme: 'Renewal' },
  { text: 'It is of the Lord\'s mercies that we are not consumed; his compassions fail not. They are new every morning.', ref: 'Lamentations 3:22-23', theme: 'Mercy' },
  { text: 'For I know the thoughts that I think toward you, saith the Lord, thoughts of peace, and not of evil, to give you a future and a hope.', ref: 'Jeremiah 29:11', theme: 'Hope' },
  { text: 'This is the day which the Lord hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24', theme: 'Gratitude' },
];

const REFLECTION_THEMES = [
  {
    keys: ['anxiety', 'anxious', 'worry', 'worried', 'fear', 'afraid', 'peace'],
    title: 'Peace for anxious thoughts',
    body: 'Your recent saves lean toward fear, trust, and peace. Stay with the passages that slow your breathing and name God as near.',
  },
  {
    keys: ['strength', 'strong', 'weary', 'tired', 'courage', 'endure'],
    title: 'Strength for the next step',
    body: 'Your library is circling endurance. Read slowly today and look for the small command God gives before the large outcome.',
  },
  {
    keys: ['hope', 'future', 'promise', 'mercy', 'grace'],
    title: 'Hope held gently',
    body: 'Your saved passages point toward mercy and promise. Let today be less about forcing certainty and more about receiving grace.',
  },
];

function getDayOfYear(): number {
  const now = new Date();
  return Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getDateString(): string {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

const EASE = { duration: 620, easing: Easing.out(Easing.cubic) };

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [lastRead] = useLastRead();
  const { highlights, notes } = useLibrary();

  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  const verse = DAILY_VERSES[getDayOfYear() % DAILY_VERSES.length];
  const progress = Math.min(lastRead.chapter / book.chapters, 1);
  const progressPct = Math.max(4, Math.round(progress * 100));

  const reflection = useMemo(() => {
    const savedText = [
      ...highlights.map(h => h.verseText),
      ...notes.map(n => `${n.verseText} ${n.noteText}`),
    ].join(' ').toLowerCase();

    if (!savedText.trim()) {
      return {
        title: 'A reflection for today',
        body: `Sit with ${verse.ref}. Notice the word or phrase your attention keeps returning to, then carry it into one ordinary moment today.`,
      };
    }

    return REFLECTION_THEMES.find(item => item.keys.some(key => savedText.includes(key))) ?? {
      title: 'What your saves are showing',
      body: 'Your recent passages are forming a pattern. Read them together and ask what God keeps repeating with patience.',
    };
  }, [highlights, notes, verse.ref]);

  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(0, withTiming(1, EASE));
    a1.value = withDelay(90, withTiming(1, EASE));
    a2.value = withDelay(165, withTiming(1, EASE));
    a3.value = withDelay(235, withTiming(1, EASE));
  }, [a0, a1, a2, a3]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 12 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 16 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 16 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 16 }] }));

  return (
    <View style={[styles.root, { backgroundColor: p.background }]}>
      <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={styles.backgroundImage} transition={320} />
      <View style={[styles.textureTint, { backgroundColor: p.textureTint }]} />
      <View style={[styles.topVeil, { backgroundColor: p.topVeil }]} />

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 96,
          },
        ]}
      >
        <Animated.View style={[styles.header, s0]}>
          <Text style={[styles.date, { color: colors.textSecondary }]}>
            {getDateString()}
          </Text>
          <Text style={[styles.greeting, { color: colors.text }]}>
            {getGreeting()}
          </Text>
        </Animated.View>

        <Animated.View
          style={[
            styles.verseCard,
            Platform.OS === 'web' ? styles.webVerseShadow : styles.nativeVerseShadow,
            { backgroundColor: p.verseGlass, borderColor: p.verseBorder },
            s1,
          ]}
        >
          {Platform.OS !== 'web' ? (
            <BlurView intensity={38} tint={scheme === 'dark' ? 'dark' : 'light'} style={styles.absoluteFill} />
          ) : null}
          <View style={[styles.verseHalo, { backgroundColor: p.verseHalo }]} />
          <View style={[styles.verseGlow, { backgroundColor: p.verseGlow }]} />
          <Text style={[styles.quoteGhost, { color: p.quoteGhost }]}>{'"'}</Text>

          <View style={styles.verseTop}>
            <View style={[styles.themePill, { backgroundColor: p.themeBg, borderColor: p.themeBorder }]}>
              <Ionicons name="sparkles-outline" size={13} color={colors.accent} />
              <Text style={[styles.themeText, { color: colors.accent }]}>Verse of the day</Text>
            </View>
            <Text style={[styles.refText, { color: colors.textSecondary }]}>{verse.ref}</Text>
          </View>

          <View style={styles.verseBody}>
            <Text style={[styles.verseText, { color: colors.text }]} numberOfLines={6}>
              {verse.text}
            </Text>
          </View>

          <View style={styles.verseBottom}>
            <Text style={[styles.themeLabel, { color: colors.textSecondary }]}>
              {verse.theme}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/bible')}
              style={({ pressed }) => [
                styles.askButton,
                {
                  backgroundColor: p.controlGlass,
                  borderColor: p.controlBorder,
                  opacity: pressed ? 0.76 : 1,
                },
              ]}
            >
              <Ionicons name="sparkles-outline" size={15} color={colors.accent} />
              <Text style={[styles.askText, { color: colors.text }]}>Ask</Text>
            </Pressable>
          </View>
        </Animated.View>

        <Animated.View style={[styles.lowerStack, s2]}>
          <Pressable
            onPress={() => router.push('/(tabs)/bible')}
            style={({ pressed }) => [
              styles.continueCard,
              { backgroundColor: p.cardGlass, borderColor: p.glassBorder, opacity: pressed ? 0.78 : 1 },
            ]}
          >
            {Platform.OS !== 'web' ? (
              <BlurView intensity={26} tint={scheme === 'dark' ? 'dark' : 'light'} style={styles.absoluteFill} />
            ) : null}
            <View style={styles.continueCopy}>
              <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Continue reading</Text>
              <Text style={[styles.bookTitle, { color: colors.text }]} numberOfLines={1}>
                {book.name} {lastRead.chapter}
              </Text>
              <Text style={[styles.chapterLine, { color: colors.textSecondary }]}>
                Chapter {lastRead.chapter} of {book.chapters}
              </Text>
            </View>
            <View style={[styles.chevron, { backgroundColor: p.controlGlass }]}>
              <Ionicons name="chevron-forward" size={17} color={colors.text} />
            </View>
            <View style={[styles.progressTrack, { backgroundColor: p.track }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.accent, width: `${progressPct}%` as any }]} />
            </View>
          </Pressable>

          <Animated.View
            style={[
              styles.reflectionCard,
              { backgroundColor: p.cardGlass, borderColor: p.glassBorder },
              s3,
            ]}
          >
            {Platform.OS !== 'web' ? (
              <BlurView intensity={26} tint={scheme === 'dark' ? 'dark' : 'light'} style={styles.absoluteFill} />
            ) : null}
            <View style={styles.reflectionHeader}>
              <View style={[styles.aiOrb, { backgroundColor: p.controlGlass }]}>
                <Ionicons name="sparkles" size={16} color={colors.accent} />
              </View>
              <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>AI reflection</Text>
            </View>
            <Text style={[styles.reflectionTitle, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.86}>
              {reflection.title}
            </Text>
            <Text style={[styles.reflectionBody, { color: colors.textSecondary }]} numberOfLines={4}>
              {reflection.body}
            </Text>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const palette = {
  light: {
    background: '#F6EFE4',
    textureTint: 'rgba(255, 251, 243, 0.16)',
    topVeil: 'rgba(255, 246, 232, 0.32)',
    verseGlass: 'rgba(255, 252, 246, 0.58)',
    verseBorder: 'rgba(255, 255, 255, 0.76)',
    verseHalo: 'rgba(255, 255, 255, 0.38)',
    verseGlow: 'rgba(235, 182, 117, 0.12)',
    quoteGhost: 'rgba(196, 131, 74, 0.08)',
    cardGlass: 'rgba(255, 252, 246, 0.58)',
    glassBorder: 'rgba(255, 255, 255, 0.62)',
    themeBg: 'rgba(196, 131, 74, 0.13)',
    themeBorder: 'rgba(196, 131, 74, 0.10)',
    controlGlass: 'rgba(246, 234, 216, 0.74)',
    controlBorder: 'rgba(129, 93, 57, 0.09)',
    track: 'rgba(217, 195, 163, 0.46)',
  },
  dark: {
    background: '#12100D',
    textureTint: 'rgba(18, 16, 13, 0.72)',
    topVeil: 'rgba(35, 27, 19, 0.44)',
    verseGlass: 'rgba(28, 24, 19, 0.68)',
    verseBorder: 'rgba(255, 255, 255, 0.08)',
    verseHalo: 'rgba(255, 255, 255, 0.035)',
    verseGlow: 'rgba(212, 149, 106, 0.07)',
    quoteGhost: 'rgba(212, 149, 106, 0.07)',
    cardGlass: 'rgba(29, 25, 20, 0.64)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    themeBg: 'rgba(212, 149, 106, 0.14)',
    themeBorder: 'rgba(212, 149, 106, 0.15)',
    controlGlass: 'rgba(40, 34, 27, 0.82)',
    controlBorder: 'rgba(255, 255, 255, 0.08)',
    track: 'rgba(74, 61, 47, 0.56)',
  },
} as const;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  absoluteFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  textureTint: {
    ...StyleSheet.absoluteFillObject,
  },
  topVeil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 290,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    gap: 12,
  },
  header: {
    minHeight: 62,
    justifyContent: 'center',
  },
  date: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  greeting: {
    marginTop: 2,
    fontSize: 29,
    fontFamily: 'SourceSerif4_600SemiBold',
    lineHeight: 35,
  },
  verseCard: {
    flex: 1.38,
    minHeight: 300,
    maxHeight: 360,
    borderRadius: 34,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 24,
    justifyContent: 'space-between',
  },
  nativeVerseShadow: {
    shadowColor: '#4F351C',
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.12,
    shadowRadius: 38,
    elevation: 8,
  },
  webVerseShadow: {
    boxShadow: '0 24px 54px rgba(83, 54, 28, 0.16)',
  },
  verseHalo: {
    position: 'absolute',
    top: -80,
    left: -60,
    right: -60,
    height: 190,
    borderBottomLeftRadius: 160,
    borderBottomRightRadius: 160,
  },
  verseGlow: {
    position: 'absolute',
    right: -70,
    bottom: -80,
    width: 210,
    height: 210,
    borderRadius: 105,
  },
  quoteGhost: {
    position: 'absolute',
    right: 28,
    bottom: 82,
    fontSize: 178,
    fontFamily: 'SourceSerif4_400Regular',
    lineHeight: 178,
  },
  verseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  themePill: {
    minHeight: 31,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  themeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  refText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.35,
    textTransform: 'uppercase',
  },
  verseBody: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 14,
  },
  verseText: {
    fontSize: 29,
    fontFamily: 'SourceSerif4_400Regular',
    lineHeight: 39,
  },
  verseBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  askButton: {
    minHeight: 43,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  askText: {
    fontSize: 14,
    fontWeight: '700',
  },
  lowerStack: {
    flex: 1,
    minHeight: 238,
    gap: 12,
  },
  continueCard: {
    flex: 0.9,
    minHeight: 128,
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 30,
  },
  continueCopy: {
    paddingRight: 56,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  bookTitle: {
    marginTop: 8,
    fontSize: 24,
    fontFamily: 'SourceSerif4_600SemiBold',
    lineHeight: 32,
  },
  chapterLine: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 19,
  },
  chevron: {
    position: 'absolute',
    top: 18,
    right: 18,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 16,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 5,
    borderRadius: 3,
  },
  reflectionCard: {
    flex: 1.28,
    minHeight: 138,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 14,
    paddingHorizontal: 17,
    paddingBottom: 16,
  },
  reflectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  aiOrb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectionTitle: {
    marginTop: 7,
    fontSize: 16,
    fontFamily: 'SourceSerif4_600SemiBold',
    lineHeight: 20,
  },
  reflectionBody: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 18,
  },
});
