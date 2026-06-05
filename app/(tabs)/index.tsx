import { useEffect, useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const CHECKIN_DRAFT_KEY = 'home_checkin_draft_v1';

// ─────────────────────────────────────────────────────────────────────────────
// STATIC PLACEHOLDER for the personalized daily reflection.
// Later this whole object is generated from the user's highlights, notes,
// saved insights and what they've been reading. Everything on the hero — the
// observation, the ways to act on it, and the supporting verse — is driven from
// here so it always reads as one coherent thought.
// ─────────────────────────────────────────────────────────────────────────────
const TODAY = {
  // `lead` and `tail` wrap the emphasized `word`.
  lead: 'The passages you’ve been keeping circle quietly around',
  word: 'stillness',
  tail: '— less a search for answers than a longing for steadiness beneath all you carry.',
  verse: { text: 'Be still, and know that I am God.', ref: 'Psalm 46:10' },
};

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

const EASE = { duration: 660, easing: Easing.out(Easing.cubic) };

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
  const { profile } = useOnboardingProfile();
  const [checkinText, setCheckinText] = useState(loadCheckinDraft);

  const readerName = profile?.name ?? 'friend';

  // staggered entry
  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(40, withTiming(1, EASE));
    a1.value = withDelay(170, withTiming(1, EASE));
    a2.value = withDelay(300, withTiming(1, EASE));
    a3.value = withDelay(430, withTiming(1, EASE));
  }, [a0, a1, a2, a3]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 16 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 16 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 16 }] }));

  const handleCheckinChange = (text: string) => {
    setCheckinText(text);
    persistCheckinDraft(text);
  };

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
          { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ───────── Greeting + the personalized reflection ───────── */}
        <Animated.View style={[styles.hero, s0]}>
          <Text style={[styles.greeting, { color: p.ink }]}>
            {getGreeting()}, <Text style={styles.greetingName}>{readerName}</Text>
          </Text>
          <Text style={[styles.message, { color: p.ink2 }]}>
            {TODAY.lead}{' '}
            <Text style={[styles.messageWord, { color: p.accent }]}>{TODAY.word}</Text>{' '}
            {TODAY.tail}
          </Text>
        </Animated.View>

        {/* ───────── Act on the reflection ───────── */}
        <Animated.View style={[styles.actions, s1]}>
          <Pressable
            onPress={() => router.push('/(tabs)/bible')}
            style={({ pressed }) => [
              styles.primaryAction,
              { backgroundColor: p.accentTint, opacity: pressed ? 0.62 : 1 },
            ]}
          >
            <Text style={[styles.primaryActionText, { color: p.accent }]}>Read a passage on {TODAY.word}</Text>
            <Text style={[styles.primaryActionArrow, { color: p.accent }]}>→</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/(tabs)/ask')}
            hitSlop={8}
            style={({ pressed }) => [styles.secondaryAction, { opacity: pressed ? 0.55 : 1 }]}
          >
            <Text style={[styles.secondaryActionText, { color: p.ink3 }]}>
              Or talk it through with Selah <Text style={{ color: p.accent }}>→</Text>
            </Text>
          </Pressable>
        </Animated.View>

        {/* ───────── Verse of the day — supports the reflection ───────── */}
        <Animated.View
          style={[styles.card, styles.verseCard, s2, { backgroundColor: p.verseFill, borderColor: p.cardBorder, shadowColor: p.shadow }]}
        >
          <Text style={[styles.verseKicker, { color: p.ink4 }]}>A verse to carry</Text>
          <Text style={[styles.verseText, { color: p.ink }]}>{TODAY.verse.text}</Text>
          <View style={styles.verseRefRow}>
            <View style={[styles.verseRefRule, { backgroundColor: p.rule }]} />
            <Text style={[styles.verseRef, { color: p.ink3 }]}>{TODAY.verse.ref}</Text>
          </View>
        </Animated.View>

        {/* ───────── Light check-in ───────── */}
        <Animated.View
          style={[styles.card, s3, { backgroundColor: p.cardFill, borderColor: p.cardBorder, shadowColor: p.shadow }]}
        >
          <Text style={[styles.checkinKicker, { color: p.ink4 }]}>A quiet check-in</Text>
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
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    bgOverlay: 'rgba(252, 247, 240, 0.30)',
    cardFill: 'rgba(255, 252, 247, 0.62)',
    verseFill: 'rgba(255, 250, 242, 0.66)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    shadow: '#3A2716',
    field: 'rgba(120, 92, 60, 0.05)',
    rule: 'rgba(120, 92, 60, 0.18)',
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
    verseFill: 'rgba(206, 123, 69, 0.08)',
    cardBorder: 'rgba(255, 255, 255, 0.07)',
    shadow: '#000000',
    field: 'rgba(255, 255, 255, 0.05)',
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
    marginBottom: 30,
    paddingHorizontal: 6,
  },
  greeting: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.6,
    includeFontPadding: false,
    marginBottom: 17,
  },
  greetingName: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  message: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 27,
    letterSpacing: 0.1,
  },
  messageWord: {
    fontFamily: 'Newsreader_400Regular_Italic',
  },

  // ── Actions
  actions: {
    paddingHorizontal: 6,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  primaryActionText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    letterSpacing: 0.1,
  },
  primaryActionArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
  },
  secondaryAction: {
    alignSelf: 'flex-start',
    marginTop: 16,
    paddingVertical: 2,
  },
  secondaryActionText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15.5,
    letterSpacing: 0.1,
  },

  // ── Cards (flat warm surfaces, matching the rest of the app)
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 22,
    marginTop: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },

  // ── Verse card
  verseCard: {
    marginTop: 34,
    paddingTop: 20,
    paddingBottom: 24,
  },
  verseKicker: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    letterSpacing: 0.2,
    marginBottom: 16,
  },
  verseText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 26,
    lineHeight: 39,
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

  // ── Check-in
  checkinKicker: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    letterSpacing: 0.2,
    marginBottom: 14,
  },
  checkinQ: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 25,
    lineHeight: 34,
    letterSpacing: -0.2,
    marginBottom: 18,
  },
  checkinField: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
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
