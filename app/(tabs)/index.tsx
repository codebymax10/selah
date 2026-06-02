import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useColorScheme,
  Pressable,
  ScrollView,
  TextInput,
  Platform,
  Settings,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';
import { GOAL_LABELS, NEED_LABELS, REASON_LABELS, useOnboardingProfile } from '@/lib/useOnboardingProfile';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const CHECKIN_DRAFT_KEY = 'home_checkin_draft_v1';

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
  { text: "It is of the Lord's mercies that we are not consumed; his compassions fail not. They are new every morning.", ref: 'Lamentations 3:22' },
  { text: 'For I know the thoughts that I think toward you, saith the Lord, thoughts of peace, and not of evil, to give you a future and a hope.', ref: 'Jeremiah 29:11' },
  { text: 'This is the day which the Lord hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24' },
  { text: 'Be still, and know that I am God.', ref: 'Psalm 46:10' },
];

type Insight = { keys: string[]; word: string; lead: string; body: string };

const INSIGHT_THEMES: Insight[] = [
  {
    keys: ['anxiety', 'anxious', 'worry', 'worried', 'fear', 'afraid', 'peace', 'still'],
    word: 'stillness',
    lead: 'lately your reading keeps returning to',
    body: 'The passages you have kept lean quiet — not the absence of trouble, but a steadiness underneath it. Let today ask less of you, and offer a little more.',
  },
  {
    keys: ['strength', 'strong', 'weary', 'tired', 'courage', 'endure', 'endurance'],
    word: 'endurance',
    lead: 'these days you keep being drawn toward',
    body: 'What you have saved speaks of holding on — the next step when the last one cost something. The invitation is not to do more, but to be carried while you do what is already in front of you.',
  },
  {
    keys: ['hope', 'future', 'promise', 'mercy', 'grace'],
    word: 'mercy',
    lead: 'something in your reading keeps circling',
    body: '"New every morning" surfaces again and again in what you mark. That is not decoration — it is a discipline. Today, receive rather than secure.',
  },
  {
    keys: ['love', 'beloved', 'heart', 'compassion', 'kind'],
    word: 'belonging',
    lead: 'your passages this week gather around',
    body: 'Beneath the verses you have set aside is a single, steady claim: that you are known and wanted, before you have done anything to earn it.',
  },
];

const DEFAULT_INSIGHT: Insight = {
  keys: [],
  word: 'a beginning',
  lead: 'with nothing yet saved, today opens toward',
  body: 'Read slowly. Notice the word your attention keeps returning to — that one is not accidental. Carry it into a single ordinary moment before the day is done.',
};

function getDayOfYear(): number {
  const now = new Date();
  return Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getCheckinQuestion(): string {
  const h = new Date().getHours();
  if (h < 12) return 'How is your soul this morning?';
  if (h < 17) return 'How is your soul this afternoon?';
  return 'How is your soul this evening?';
}

const EASE = { duration: 640, easing: Easing.out(Easing.cubic) };

function loadCheckinDraft(): string {
  if (Platform.OS !== 'ios') return '';
  const draft = Settings.get(CHECKIN_DRAFT_KEY);
  return typeof draft === 'string' ? draft : '';
}

function persistCheckinDraft(text: string) {
  if (Platform.OS === 'ios') {
    Settings.set({ [CHECKIN_DRAFT_KEY]: text });
  }
}

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [lastRead] = useLastRead();
  const { highlights, notes } = useLibrary();
  const { profile } = useOnboardingProfile();
  const [checkinText, setCheckinText] = useState(loadCheckinDraft);

  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  const verse = DAILY_VERSES[getDayOfYear() % DAILY_VERSES.length];
  const progress = Math.min(lastRead.chapter / book.chapters, 1);
  const progressPct = Math.max(5, Math.round(progress * 100));

  const insight = useMemo(() => {
    const savedText = [
      ...highlights.map(h => h.verseText),
      ...notes.map(n => `${n.verseText} ${n.noteText}`),
    ].join(' ').toLowerCase();
    if (!savedText.trim()) return DEFAULT_INSIGHT;
    return INSIGHT_THEMES.find(t => t.keys.some(k => savedText.includes(k))) ?? DEFAULT_INSIGHT;
  }, [highlights, notes]);

  const readerName = profile?.name ?? 'friend';
  const personalizedInsight = useMemo(() => {
    if (!profile) return insight.body;
    const needsText = profile.needs.map(item => NEED_LABELS[item].toLowerCase()).join(', ');
    return `${insight.body} Your ${GOAL_LABELS[profile.goal].toLowerCase()} rhythm is shaped around ${needsText}, with Selah tuned to ${REASON_LABELS[profile.reason].toLowerCase()}.`;
  }, [insight.body, profile]);

  // staggered entry
  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(40, withTiming(1, EASE));
    a1.value = withDelay(160, withTiming(1, EASE));
    a2.value = withDelay(280, withTiming(1, EASE));
    a3.value = withDelay(400, withTiming(1, EASE));
  }, [a0, a1, a2, a3]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 16 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 16 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 16 }] }));

  const handleCheckinChange = (text: string) => {
    setCheckinText(text);
    persistCheckinDraft(text);
  };

  const blurIntensity = scheme === 'dark' ? 30 : 46;
  const blurTint = scheme === 'dark' ? 'dark' : 'light';

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#151515', '#101112', '#0A0B0D']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.bgOverlay }]} />
        </>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ───────── Hero: greeting woven with the insight ───────── */}
        <Animated.View style={[styles.hero, s0]}>
          <View style={styles.datelineRow}>
            <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.dateline, { color: p.ink4 }]}>
              DAY {getDayOfYear()} <Text style={{ color: p.ink3 }}>WITH SELAH</Text>
            </Text>
          </View>
          <Text style={[styles.heroText, { color: p.ink }]}>
            {getGreeting()}, {readerName} — {insight.lead}{' '}
            <Text style={[styles.heroWord, { color: p.accent }]}>{insight.word}</Text>.
          </Text>
          <Text style={[styles.heroBody, { color: p.ink2 }]}>{personalizedInsight}</Text>
        </Animated.View>

        {/* ───────── Verse of the day — featured ───────── */}
        <Animated.View style={s1}>
          <BlurView
            intensity={blurIntensity}
            tint={blurTint}
            style={[styles.card, styles.verseCard, { borderColor: p.cardBorder, shadowColor: p.shadow }]}
          >
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.verseFill }]} />
            <View style={styles.kickerRow}>
              <View style={[styles.eyebrowDot, { backgroundColor: p.accent }]} />
              <Text style={[styles.kicker, { color: p.accent }]}>Verse for today</Text>
            </View>
            <Text style={[styles.verseText, { color: p.ink }]}>{verse.text}</Text>
            <View style={styles.verseRefRow}>
              <View style={[styles.verseRefRule, { backgroundColor: p.rule }]} />
              <Text style={[styles.verseRef, { color: p.ink3 }]}>{verse.ref}</Text>
            </View>
          </BlurView>
        </Animated.View>

        {/* ───────── Continue reading ───────── */}
        <Animated.View style={s2}>
          <BlurView
            intensity={blurIntensity}
            tint={blurTint}
            style={[styles.card, { borderColor: p.cardBorder, shadowColor: p.shadow }]}
          >
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.cardFill }]} />
            <Text style={[styles.kicker, styles.kickerSpaced, { color: p.ink3 }]}>Continue reading</Text>
            <View style={styles.readRow}>
              <View style={styles.readTitleWrap}>
                <Text style={[styles.readTitle, { color: p.ink }]} numberOfLines={1}>
                  {book.name}
                </Text>
                <Text style={[styles.readSub, { color: p.ink4 }]}>
                  Chapter {lastRead.chapter} of {book.chapters}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/(tabs)/bible')}
                style={({ pressed }) => [
                  styles.resumeBtn,
                  { backgroundColor: p.accentTint, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.resumeText, { color: p.accent }]}>Resume →</Text>
              </Pressable>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: p.track }]}>
              <View style={[styles.progressFill, { backgroundColor: p.accent, width: `${progressPct}%` }]} />
            </View>
          </BlurView>
        </Animated.View>

        {/* ───────── Light check-in ───────── */}
        <Animated.View style={s3}>
          <BlurView
            intensity={blurIntensity}
            tint={blurTint}
            style={[styles.card, { borderColor: p.cardBorder, shadowColor: p.shadow }]}
          >
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.cardFill }]} />
            <Text style={[styles.kicker, styles.kickerSpaced, { color: p.ink3 }]}>A quiet check-in</Text>
            <Text style={[styles.checkinQ, { color: p.ink }]}>{getCheckinQuestion()}</Text>
            <View style={[styles.checkinField, { backgroundColor: p.field, borderColor: p.cardBorder }]}>
              <TextInput
                style={[styles.checkinInput, { color: p.ink2 }]}
                value={checkinText}
                onChangeText={handleCheckinChange}
                placeholder="A few honest words…"
                placeholderTextColor={p.ink4}
                multiline
                textAlignVertical="top"
                selectionColor={p.accent}
                scrollEnabled={false}
              />
            </View>
          </BlurView>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    bgOverlay: 'rgba(252, 247, 240, 0.30)',
    cardFill: 'rgba(255, 252, 247, 0.72)',
    verseFill: 'rgba(255, 250, 242, 0.80)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    shadow: '#3A2716',
    field: 'rgba(120, 92, 60, 0.05)',
    track: 'rgba(120, 92, 60, 0.13)',
    rule: 'rgba(120, 92, 60, 0.22)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentTint: 'rgba(181, 98, 46, 0.10)',
  },
  dark: {
    bg: '#0A0B0D',
    bgOverlay: 'transparent',
    cardFill: 'rgba(255, 255, 255, 0.05)',
    verseFill: 'rgba(206, 123, 69, 0.075)',
    cardBorder: 'rgba(255, 255, 255, 0.07)',
    shadow: '#000000',
    field: 'rgba(255, 255, 255, 0.05)',
    track: 'rgba(255, 255, 255, 0.11)',
    rule: 'rgba(255, 255, 255, 0.16)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentTint: 'rgba(206, 123, 69, 0.14)',
  },
} as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },

  // ── Hero
  hero: {
    marginBottom: 22,
    paddingHorizontal: 6,
  },
  datelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 16,
  },
  datelineTick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  dateline: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.2,
  },
  heroText: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 32,
    lineHeight: 43,
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  heroWord: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  heroBody: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 26,
    letterSpacing: 0.1,
    marginTop: 17,
  },

  // ── Card shell (frosted glass)
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 24,
    marginTop: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  eyebrowDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  kicker: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.1,
  },
  kickerSpaced: {
    marginBottom: 16,
  },

  // ── Verse card (featured)
  verseCard: {
    paddingTop: 24,
    paddingBottom: 26,
  },
  verseText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 25,
    lineHeight: 38,
    letterSpacing: 0.2,
  },
  verseRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
  },
  verseRefRule: {
    width: 24,
    height: 1,
  },
  verseRef: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.2,
  },

  // ── Continue reading
  readRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  readTitleWrap: {
    flex: 1,
  },
  readTitle: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  readSub: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.1,
    marginTop: 6,
  },
  resumeBtn: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  resumeText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.2,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    marginTop: 22,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
  },

  // ── Check-in
  checkinQ: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 25,
    lineHeight: 34,
    letterSpacing: -0.2,
    marginBottom: 18,
  },
  checkinField: {
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 92,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  checkinInput: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 26,
    minHeight: 64,
    padding: 0,
  },
});
