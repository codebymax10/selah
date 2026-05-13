import { useEffect } from 'react';
import {
  View, Text, StyleSheet,
  useColorScheme, TouchableOpacity, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withTiming, withDelay, Easing,
} from 'react-native-reanimated';
import { Colors } from '@/constants/Colors';
import { useLastRead } from '@/lib/useLastRead';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';

// Source Serif 4 → content / display text (verse, book name, greeting, headlines)
// System SF Pro  → UI chrome (labels, metadata, body copy)

const DAILY_VERSES = [
  { text: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.', ref: 'John 3:16' },
  { text: 'The Lord is my shepherd; I shall not want.', ref: 'Psalm 23:1' },
  { text: 'I can do all things through Christ which strengtheneth me.', ref: 'Philippians 4:13' },
  { text: 'Trust in the Lord with all thine heart; and lean not unto thine own understanding.', ref: 'Proverbs 3:5' },
  { text: 'Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.', ref: 'Joshua 1:9' },
  { text: 'And we know that all things work together for good to them that love God, to them who are called according to his purpose.', ref: 'Romans 8:28' },
  { text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.', ref: 'Matthew 11:28' },
  { text: 'The Lord thy God in the midst of thee is mighty; he will save, he will rejoice over thee with joy.', ref: 'Zephaniah 3:17' },
  { text: 'In every thing by prayer and supplication with thanksgiving let your requests be made known unto God.', ref: 'Philippians 4:6' },
  { text: 'They that wait upon the Lord shall renew their strength; they shall mount up with wings as eagles.', ref: 'Isaiah 40:31' },
  { text: 'Create in me a clean heart, O God; and renew a right spirit within me.', ref: 'Psalm 51:10' },
  { text: 'It is of the Lord\'s mercies that we are not consumed; his compassions fail not. They are new every morning.', ref: 'Lamentations 3:22–23' },
  { text: 'For I know the thoughts that I think toward you, saith the Lord, thoughts of peace, and not of evil, to give you a future and a hope.', ref: 'Jeremiah 29:11' },
  { text: 'This is the day which the Lord hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24' },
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

const EASE = { duration: 540, easing: Easing.out(Easing.cubic) };

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [lastRead] = useLastRead();

  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  const verse = DAILY_VERSES[getDayOfYear() % DAILY_VERSES.length];
  const progress = Math.min(lastRead.chapter / book.chapters, 1);

  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(0,   withTiming(1, EASE));
    a1.value = withDelay(90,  withTiming(1, EASE));
    a2.value = withDelay(170, withTiming(1, EASE));
    a3.value = withDelay(245, withTiming(1, EASE));
  }, []);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 14 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 14 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 14 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 14 }] }));

  const border = {
    borderWidth: 1,
    borderColor: scheme === 'light' ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)',
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 84,
        },
      ]}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <Animated.View style={[styles.header, s0]}>
        <Text style={[styles.dateText, { color: colors.textSecondary }]}>
          {getDateString()}
        </Text>
        <Text style={[styles.greeting, { color: colors.text }]}>
          {getGreeting()}
        </Text>
      </Animated.View>

      {/* ── Cards ──────────────────────────────────────────────── */}
      <View style={styles.cards}>

        {/* Verse of the day — gets more space */}
        <Animated.View style={[styles.verseWrapper, s1]}>
          <View style={[styles.card, styles.verseCard, { backgroundColor: colors.surface }]}>
            <View>
              <Text style={[styles.verseLabel, { color: colors.textSecondary }]}>
                Verse of the day
              </Text>
              <Text
                style={[styles.verseText, { color: colors.text, marginTop: 12 }]}
                numberOfLines={4}
              >
                {'“'}{verse.text}{'”'}
              </Text>
            </View>
            <View style={styles.verseFooter}>
              <View style={[styles.accentLine, { backgroundColor: colors.accent }]} />
              <Text style={[styles.verseRef, { color: colors.accent }]}>
                {verse.ref}
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Continue reading */}
        <Animated.View style={[styles.smallWrapper, s2]}>
          <TouchableOpacity
            activeOpacity={0.72}
            onPress={() => router.push('/(tabs)/bible')}
            style={[styles.card, styles.utilCard, { backgroundColor: colors.surface }, border]}
          >
            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Continue reading
              </Text>
              {Platform.OS === 'ios'
                ? <SymbolView name="chevron.right" size={11} tintColor={colors.textSecondary} />
                : <Text style={{ color: colors.textSecondary, fontSize: 16, lineHeight: 18 }}>›</Text>
              }
            </View>
            <View>
              <Text style={[styles.bookTitle, { color: colors.text }]}>
                {book.name}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary, marginTop: 3 }]}>
                Chapter {lastRead.chapter} of {book.chapters}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.accentSubtle }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.accent, width: `${Math.round(progress * 100)}%` as any },
                ]}
              />
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* Your reflection */}
        <Animated.View style={[styles.smallWrapper, s3]}>
          <View style={[styles.card, styles.utilCard, { backgroundColor: colors.surface }, border]}>
            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Your reflection
              </Text>
              {Platform.OS === 'ios' && (
                <SymbolView name="sparkles" size={12} tintColor={colors.textSecondary} />
              )}
            </View>
            <View>
              <Text style={[styles.aiHeadline, { color: colors.text }]}>
                Personalized insights coming soon
              </Text>
              <Text
                style={[styles.aiBody, { color: colors.textSecondary, marginTop: 6 }]}
                numberOfLines={2}
              >
                AI-powered reflections tailored to what you're reading in Scripture.
              </Text>
            </View>
          </View>
        </Animated.View>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 20,
  },

  header: {
    gap: 3,
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '400',
  },
  greeting: {
    fontSize: 22,
    fontFamily: 'SourceSerif4_400Regular',
    letterSpacing: -0.2,
    lineHeight: 28,
  },

  cards: {
    flex: 1,
    gap: 12,
  },

  // Verse card gets 1.5× the space of each small card
  verseWrapper: {
    flex: 1.5,
  },
  smallWrapper: {
    flex: 1,
  },

  // Base — shared by all cards
  card: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 20,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  // Hero tier — floats above the page, no border
  verseCard: {
    borderRadius: 20,
    paddingVertical: 26,
    paddingHorizontal: 26,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.11,
    shadowRadius: 20,
    elevation: 6,
  },
  // Utility tier — grounded, outlined, compact
  utilCard: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  // Quieter label for the verse card — lets the text breathe
  verseLabel: {
    fontSize: 11,
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  // Source Serif 4 — verse content
  verseText: {
    fontSize: 20,
    fontFamily: 'SourceSerif4_400Regular',
    fontStyle: 'italic',
    lineHeight: 31,
    letterSpacing: -0.1,
  },
  verseFooter: {
    gap: 8,
  },
  accentLine: {
    width: 22,
    height: 1.5,
    borderRadius: 1,
  },
  // Source Serif 4 — pairs with verse
  verseRef: {
    fontSize: 13,
    fontFamily: 'SourceSerif4_400Regular',
  },

  // Source Serif 4 — book name is display content
  bookTitle: {
    fontSize: 26,
    fontFamily: 'SourceSerif4_600SemiBold',
    letterSpacing: -0.4,
    lineHeight: 32,
  },
  // system font — metadata
  meta: {
    fontSize: 14,
    fontWeight: '400',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },

  // Source Serif 4 — headline is content
  aiHeadline: {
    fontSize: 18,
    fontFamily: 'SourceSerif4_600SemiBold',
    letterSpacing: -0.3,
    lineHeight: 25,
  },
  // system font — body copy
  aiBody: {
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 21,
  },
});
