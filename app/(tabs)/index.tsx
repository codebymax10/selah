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
  withTiming,
} from 'react-native-reanimated';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile, type CurrentNeed } from '@/lib/useOnboardingProfile';
import { useStreak } from '@/lib/useStreak';
import { useJourney } from '@/lib/useJourney';
import JourneyCard from '@/components/JourneyCard';
import { setVerseTarget } from '@/lib/verseTarget';
import { generateQuickPrayer } from '@/lib/quickPrayer';
import { generateDevotional } from '@/lib/quickDevotional';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = Easing.out(Easing.cubic);

// The day index drives which saved highlight resurfaces in "Worth returning
// to", rotated so a different one comes back each day.
function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

function getGreeting(): string {
  return 'Hello';
}

// The minimal shape the "return" card needs — a saved highlight is a superset,
// so both a real save and a curated opener flow through the same render path.
type ReturnVerse = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  verseText: string;
};

// A brand-new reader has nothing saved yet, so the "worth returning to" card
// would vanish and leave the page feeling unfinished. Instead we open with a
// curated verse keyed to why they came (their first onboarding need), so there
// is always something to sit with — and a natural first verse to highlight,
// which then replaces it with the real thing. KJV to match the default
// translation; the card truncates long ones the same way it does a highlight.
const STARTER_VERSES: Record<CurrentNeed, ReturnVerse> = {
  explanations: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 119, verse: 105,
    verseText: 'Thy word is a lamp unto my feet, and a light unto my path.',
  },
  verses: {
    bookId: 'isaiah', bookName: 'Isaiah', chapter: 41, verse: 10,
    verseText: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.',
  },
  reading_path: {
    bookId: 'lamentations', bookName: 'Lamentations', chapter: 3, verse: 22, verseEnd: 23,
    verseText: "It is of the LORD's mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.",
  },
  reflection: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 46, verse: 10,
    verseText: 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.',
  },
  prayer: {
    bookId: 'philippians', bookName: 'Philippians', chapter: 4, verse: 6, verseEnd: 7,
    verseText: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
  },
  answers: {
    bookId: 'proverbs', bookName: 'Proverbs', chapter: 3, verse: 5, verseEnd: 6,
    verseText: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.',
  },
  other: {
    bookId: 'psalms', bookName: 'Psalms', chapter: 23, verse: 1,
    verseText: 'The LORD is my shepherd; I shall not want.',
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// The material system. One rule governs every surface: only opaque surfaces
// carry shadows. The greeting is bare type; the prayer reply card is fused
// ivory; the highlight thread is a translucent margin-rule block.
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

// The entrance plays on cold open only — replaying it on every tab return
// reads as jank rather than ceremony.
let entrancePlayed = false;

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, loading: profileLoading } = useOnboardingProfile();
  const [, setLastRead] = useLastRead();
  const { highlights, notes, reflections, insights } = useLibrary();
  const { active: journey, history: journeyHistory, loading: journeyLoading } = useJourney();
  const [checkIn, setCheckIn] = useState('');
  const [prayer, setPrayer] = useState<string | null>(null);
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerError, setPrayerError] = useState<string | null>(null);
  const [devotional, setDevotional] = useState<string | null>(null);
  const [devotionalLoading, setDevotionalLoading] = useState(false);
  const [devotionalError, setDevotionalError] = useState<string | null>(null);

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';
  const day = dayOfYear(new Date());

  const activityTimestamps = useMemo(
    () => [...highlights, ...notes, ...reflections, ...insights].map(item => item.savedAt),
    [highlights, notes, reflections, insights],
  );
  const streak = useStreak(activityTimestamps);

  // Worth returning to: a saved highlight resurfaced to revisit, rotated by day
  // so a different one comes back each day. A brand-new reader has nothing saved
  // yet — rather than let the card (and the page) fall away, we open with a
  // curated verse keyed to their first onboarding need. It hands off to the real
  // rotation the moment they highlight anything.
  const returnVerse = useMemo<ReturnVerse | null>(() => {
    if (highlights.length > 0) {
      const sorted = [...highlights].sort((a, b) => a.savedAt - b.savedAt);
      return sorted[day % sorted.length];
    }
    if (profileLoading) return null; // avoid a flash of the default before the need resolves
    return STARTER_VERSES[profile?.needs?.[0] ?? 'other'];
  }, [highlights, day, profile, profileLoading]);

  // The card is showing the curated opener, not something the reader saved.
  const isStarter = returnVerse != null && highlights.length === 0;

  // Pre-truncate so a very long verse doesn't dominate the card.
  const returnQuote = useMemo(() => {
    if (!returnVerse) return '';
    const t = returnVerse.verseText.trim().replace(/\s+/g, ' ');
    return t.length > 150 ? `${t.slice(0, 150).trimEnd()}…` : t;
  }, [returnVerse]);

  // ── Entrance choreography — one pass, no loops ─────────────────────────────
  const initial = entrancePlayed ? 1 : 0;
  const a0 = useSharedValue(initial); // greeting
  const a2 = useSharedValue(initial); // reply card
  const a4 = useSharedValue(initial); // thread

  useEffect(() => {
    if (entrancePlayed) return;
    entrancePlayed = true;
    a0.value = withTiming(1, { duration: 500, easing: EASE });
    a2.value = withDelay(120, withTiming(1, { duration: 550, easing: EASE }));
    a4.value = withDelay(220, withTiming(1, { duration: 550, easing: EASE }));
  }, [a0, a2, a4]);

  const headerStyle = useAnimatedStyle(() => ({
    opacity: a0.value,
    transform: [{ translateY: (1 - a0.value) * 8 }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: a2.value,
    transform: [{ translateY: (1 - a2.value) * 12 }],
  }));
  const threadStyle = useAnimatedStyle(() => ({
    opacity: a4.value,
    transform: [{ translateY: (1 - a4.value) * 10 }],
  }));

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    }, []),
  );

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

  function openAccount() {
    Haptics.selectionAsync();
    router.navigate('/(tabs)/account');
  }

  function openJourneyDay(dayIndex: number) {
    router.push(`/journey/${dayIndex}`);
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
          <View style={styles.headerActions}>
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
            <Pressable
              onPress={openAccount}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Account"
              style={({ pressed }) => [
                styles.avatarBtn,
                {
                  backgroundColor: p.card,
                  borderColor: p.cardBorder,
                  shadowColor: p.shadow,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.avatarInitial, { color: p.ink }]}>
                {firstName.charAt(0).toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* ── 2 · The journey: the screen's star. A personalized reading plan on
             a deep ink "fine edition" card — crisp bone serif, one gilt accent,
             the one bold object on the page. ── */}
        <Animated.View style={cardStyle}>
          <JourneyCard
            active={journey}
            hasHistory={journeyHistory.length > 0}
            loading={journeyLoading}
            onContinue={openJourneyDay}
            onOpenCreate={() => { router.push('/journey/new'); }}
          />
        </Animated.View>

        {/* ── 3 · Pray — a quiet card. ── */}
        <Animated.View style={[styles.station, cardStyle]}>
          <View style={[styles.cardShadow, { shadowColor: p.shadow }]}>
            <View style={[styles.card, { backgroundColor: p.card }]}>
              <View style={styles.cardEyebrowRow}>
                <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
                <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>PRAYER FOR RIGHT NOW</Text>
              </View>

              {prayer ? (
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
                      <View style={[styles.cardRule, { backgroundColor: checkIn.trim() ? p.accent : p.divider }]} />
                    </View>
                    <Pressable
                      onPress={prayForThis}
                      hitSlop={8}
                      disabled={prayerLoading || !checkIn.trim()}
                      style={({ pressed }) => [
                        styles.cardSend,
                        { backgroundColor: checkIn.trim() ? p.accent : p.accentTint, borderColor: p.accentBorder, opacity: pressed ? 0.6 : 1 },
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

        {/* ── 4 · Return — a saved highlight resurfaced, with a short devotional
             written on it. The thread tapers out below the last card. ── */}
        {returnVerse && (
          <Animated.View style={[styles.station, threadStyle]}>
            <View style={[styles.threadCard, { backgroundColor: p.rowFill, borderColor: p.cardBorder, shadowColor: p.shadow }]}>
              <View style={styles.cardEyebrowRow}>
                <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
                <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>
                  {isStarter ? 'A VERSE TO BEGIN WITH' : 'WORTH RETURNING TO'}
                </Text>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  avatarInitial: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    lineHeight: 20,
    includeFontPadding: false,
    marginTop: -1,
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

  // 2 · The reply card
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

  // 3 · Still with you — same card family as the reply card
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

  // Quieter cards below the hero, same family, clean vertical rhythm.
  station: {
    marginTop: 22,
    marginHorizontal: 24,
  },
});
