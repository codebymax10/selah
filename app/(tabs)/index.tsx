import { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useColorScheme,
  Pressable,
  ScrollView,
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
import { BIBLE_BOOKS } from '@/constants/BibleBooks';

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

const REFLECTIONS = [
  { title: 'Meaning', prompt: 'Explain this in simple language', icon: 'reader-outline' as const },
  { title: 'Context', prompt: 'Show the surrounding chapter', icon: 'book-outline' as const },
  { title: 'Prayer', prompt: 'Turn this into a quiet prayer', icon: 'sparkles-outline' as const },
];

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');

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
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [lastRead] = useLastRead();

  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  const verse = DAILY_VERSES[getDayOfYear() % DAILY_VERSES.length];
  const progress = Math.min(lastRead.chapter / book.chapters, 1);
  const progressPct = Math.max(4, Math.round(progress * 100));
  const p = palette[scheme];

  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(0, withTiming(1, EASE));
    a1.value = withDelay(95, withTiming(1, EASE));
    a2.value = withDelay(175, withTiming(1, EASE));
    a3.value = withDelay(250, withTiming(1, EASE));
  }, [a0, a1, a2, a3]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 14 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 18 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 18 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 18 }] }));

  return (
    <View style={[styles.root, { backgroundColor: p.background }]}>
      <Image
        source={BACKGROUND_TEXTURE}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
        transition={320}
      />
      <View style={[styles.textureTint, { backgroundColor: p.textureTint }]} />
      <View style={[styles.topVeil, { backgroundColor: p.topVeil }]} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 22,
            paddingBottom: insets.bottom + 114,
          },
        ]}
      >
        <Animated.View style={[styles.header, s0]}>
          <View>
            <Text style={[styles.date, { color: colors.textSecondary }]}>
              {getDateString()}
            </Text>
            <Text style={[styles.greeting, { color: colors.text }]}>
              {getGreeting()}
            </Text>
            <Text style={[styles.headerSubtext, { color: colors.textSecondary }]}>
              A quiet reading for today
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/(tabs)/account')}
            style={({ pressed }) => [
              styles.profileButton,
              {
                backgroundColor: p.glass,
                borderColor: p.glassBorder,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            {Platform.OS !== 'web' ? (
              <BlurView
                intensity={32}
                tint={scheme === 'dark' ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Ionicons name="person-circle-outline" size={23} color={colors.text} />
          </Pressable>
        </Animated.View>

        <Animated.View
          style={[
            styles.passage,
            Platform.OS === 'web' ? styles.webPassageShadow : styles.nativePassageShadow,
            { backgroundColor: p.paper, borderColor: p.paperBorder },
            s1,
          ]}
        >
          <View style={[styles.paperShade, { backgroundColor: p.paperShade }]} />
          <Text style={[styles.quoteWatermark, { color: p.quoteWatermark }]}>“</Text>
          <View style={styles.passageHeader}>
            <View style={[styles.themeMark, { backgroundColor: p.themeBg, borderColor: p.themeBorder }]}>
              <Ionicons name="leaf-outline" size={13} color={colors.accent} />
              <Text style={[styles.theme, { color: colors.accent }]}>{verse.theme}</Text>
            </View>
            <Text style={[styles.refTop, { color: colors.textSecondary }]}>{verse.ref}</Text>
          </View>

          <View style={styles.verseWrap}>
            <Text style={[styles.verse, { color: colors.text }]} numberOfLines={7}>
              {verse.text}
            </Text>
          </View>

          <View style={styles.passageFooter}>
            <Pressable
              onPress={() => router.push('/(tabs)/bible')}
              style={({ pressed }) => [
                styles.primaryButton,
                { backgroundColor: colors.text, opacity: pressed ? 0.82 : 1 },
              ]}
            >
              <Text style={[styles.primaryButtonText, { color: p.buttonText }]}>
                Read passage
              </Text>
              <Ionicons name="arrow-forward" size={15} color={p.buttonText} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/(tabs)/bible')}
              style={({ pressed }) => [
                styles.secondaryButton,
                {
                  backgroundColor: p.softControl,
                  borderColor: p.controlBorder,
                  opacity: pressed ? 0.74 : 1,
                },
              ]}
            >
              <Ionicons name="sparkles-outline" size={15} color={colors.accent} />
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
                Ask
              </Text>
            </Pressable>
          </View>
        </Animated.View>

        <Animated.View style={[styles.continueShell, s2]}>
          <Pressable
            onPress={() => router.push('/(tabs)/bible')}
            style={({ pressed }) => [
              styles.continueCard,
              {
                backgroundColor: p.glass,
                borderColor: p.glassBorder,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            {Platform.OS !== 'web' ? (
              <BlurView
                intensity={26}
                tint={scheme === 'dark' ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View style={styles.continueText}>
              <Text style={[styles.continueLabel, { color: colors.textSecondary }]}>
                Continue reading
              </Text>
              <Text style={[styles.bookTitle, { color: colors.text }]} numberOfLines={1}>
                {book.name} {lastRead.chapter}
              </Text>
              <Text style={[styles.chapterLine, { color: colors.textSecondary }]}>
                Chapter {lastRead.chapter} of {book.chapters}
              </Text>
            </View>
            <View style={styles.continueRight}>
              <View style={[styles.chevron, { backgroundColor: p.softControl }]}>
                <Ionicons name="chevron-forward" size={17} color={colors.text} />
              </View>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: p.track }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.accent, width: `${progressPct}%` as any },
                ]}
              />
            </View>
          </Pressable>
        </Animated.View>

        <Animated.View style={[styles.reflectionArea, s3]}>
          <Text style={[styles.reflectionTitle, { color: colors.text }]}>
            Reflect
          </Text>
          <View style={styles.reflectionList}>
            {REFLECTIONS.map((item) => (
              <Pressable
                key={item.title}
                onPress={() => router.push('/(tabs)/bible')}
                style={({ pressed }) => [
                  styles.reflectionRow,
                  {
                    backgroundColor: p.row,
                    borderColor: p.glassBorder,
                    opacity: pressed ? 0.74 : 1,
                  },
                ]}
              >
                <View style={[styles.reflectionIcon, { backgroundColor: p.softControl }]}>
                  <Ionicons name={item.icon} size={17} color={colors.accent} />
                </View>
                <View style={styles.reflectionCopy}>
                  <Text style={[styles.reflectionName, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.reflectionPrompt, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.prompt}
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={15} color={colors.textSecondary} />
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const palette = {
  light: {
    background: '#F6EFE4',
    textureTint: 'rgba(255, 251, 243, 0.18)',
    topVeil: 'rgba(255, 245, 226, 0.34)',
    paper: 'rgba(255, 253, 248, 0.86)',
    paperShade: 'rgba(255, 250, 241, 0.42)',
    paperBorder: 'rgba(255, 255, 255, 0.72)',
    border: 'rgba(81, 65, 45, 0.11)',
    glass: 'rgba(255, 252, 245, 0.64)',
    glassBorder: 'rgba(255, 255, 255, 0.62)',
    themeBg: 'rgba(196, 131, 74, 0.12)',
    themeBorder: 'rgba(196, 131, 74, 0.10)',
    softControl: 'rgba(244, 232, 213, 0.72)',
    controlBorder: 'rgba(129, 93, 57, 0.09)',
    track: 'rgba(217, 195, 163, 0.46)',
    row: 'rgba(255, 252, 246, 0.68)',
    quoteWatermark: 'rgba(196, 131, 74, 0.08)',
    buttonText: '#FFFDF8',
  },
  dark: {
    background: '#12100D',
    textureTint: 'rgba(18, 16, 13, 0.72)',
    topVeil: 'rgba(35, 27, 19, 0.42)',
    paper: 'rgba(27, 23, 18, 0.90)',
    paperShade: 'rgba(255, 255, 255, 0.035)',
    paperBorder: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.09)',
    glass: 'rgba(29, 25, 20, 0.68)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    themeBg: 'rgba(212, 149, 106, 0.14)',
    themeBorder: 'rgba(212, 149, 106, 0.15)',
    softControl: 'rgba(40, 34, 27, 0.82)',
    controlBorder: 'rgba(255, 255, 255, 0.08)',
    track: 'rgba(74, 61, 47, 0.56)',
    row: 'rgba(29, 25, 20, 0.68)',
    quoteWatermark: 'rgba(212, 149, 106, 0.07)',
    buttonText: '#12100D',
  },
} as const;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  textureTint: {
    ...StyleSheet.absoluteFillObject,
  },
  topVeil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  content: {
    paddingHorizontal: 20,
    gap: 14,
  },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  headerSubtext: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 19,
  },
  profileButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  passage: {
    minHeight: 430,
    borderRadius: 30,
    borderWidth: 1,
    padding: 24,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  nativePassageShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.10,
    shadowRadius: 34,
    elevation: 7,
  },
  webPassageShadow: {
    boxShadow: '0 24px 52px rgba(83, 54, 28, 0.14)',
  },
  paperShade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  quoteWatermark: {
    position: 'absolute',
    right: 22,
    bottom: 66,
    fontSize: 190,
    fontFamily: 'SourceSerif4_400Regular',
    lineHeight: 190,
  },
  passageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  themeMark: {
    minHeight: 30,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  theme: {
    fontSize: 12,
    fontWeight: '700',
  },
  refTop: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  verseWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 34,
  },
  verse: {
    flex: 1,
    fontSize: 30,
    fontFamily: 'SourceSerif4_400Regular',
    lineHeight: 43,
  },
  passageFooter: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 999,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    minWidth: 92,
    minHeight: 52,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  continueShell: {
    overflow: 'hidden',
    borderRadius: 24,
  },
  continueCard: {
    minHeight: 118,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 16,
  },
  continueText: {
    paddingRight: 50,
  },
  continueLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  bookTitle: {
    marginTop: 3,
    fontSize: 25,
    fontFamily: 'SourceSerif4_600SemiBold',
    lineHeight: 31,
  },
  chapterLine: {
    marginTop: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  continueRight: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  chevron: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 15,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 5,
    borderRadius: 3,
  },
  reflectionArea: {
    gap: 10,
  },
  reflectionTitle: {
    fontSize: 18,
    fontFamily: 'SourceSerif4_600SemiBold',
    lineHeight: 24,
  },
  reflectionList: {
    gap: 8,
  },
  reflectionRow: {
    minHeight: 66,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  reflectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectionCopy: {
    flex: 1,
    minWidth: 0,
  },
  reflectionName: {
    fontSize: 14,
    fontWeight: '700',
  },
  reflectionPrompt: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
  },
});
