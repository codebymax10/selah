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
  withTiming,
} from 'react-native-reanimated';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';
import { useLastRead } from '@/lib/useLastRead';
import { useLibrary } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { useStreak } from '@/lib/useStreak';
import { setVerseTarget } from '@/lib/verseTarget';
import { setAskPrefill } from '@/lib/askPrefill';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = Easing.out(Easing.cubic);

// ─────────────────────────────────────────────────────────────────────────────
// Daily verse — curated rotation (KJV, public domain), chosen by day of the
// year so it changes at midnight and renders instantly offline. Words wrapped
// in ~tildes~ are set in italic — one emphasized word per verse, curated, never
// guessed. |Pipes| are hand-set line breaks on phrase boundaries, sized so each
// segment fits its tier's measure — auto-wrap dangles verbs mid-phrase.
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
    shadow: '#3A2716',
    shadowDeep: '#3A2716',
    gilt: '#B5622E',
    giltFrame: 'rgba(181, 98, 46, 0.22)',
    giltRule: 'rgba(181, 98, 46, 0.55)',
    plateInk: '#33241A',
    plateAction: 'rgba(181, 98, 46, 0.78)',
    // the reply card + satellites — subtle translucent surfaces, matched to the
    // onboarding option/auth buttons: faint ivory wash, soft warm hairline. The
    // terracotta band fused below is the one solid-accent primary action.
    card: 'rgba(255, 251, 244, 0.50)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    cardInk: '#33241A',
    placeholder: '#968675',
    divider: 'rgba(74, 52, 32, 0.09)',
    // satellites
    rowFill: 'rgba(255, 251, 244, 0.50)',
    rowFillPressed: 'rgba(244, 235, 222, 0.62)',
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
    shadow: '#000000',
    shadowDeep: '#000000',
    gilt: '#C8955F',
    giltFrame: 'rgba(217, 169, 113, 0.32)',
    giltRule: 'rgba(217, 169, 113, 0.50)',
    plateInk: '#F7EEDF',
    plateAction: 'rgba(217, 163, 107, 0.62)',
    card: 'rgba(255, 255, 255, 0.04)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    cardInk: '#F1EEE8',
    placeholder: '#9A9791',
    divider: 'rgba(255, 255, 255, 0.10)',
    rowFill: 'rgba(255, 255, 255, 0.05)',
    rowFillPressed: 'rgba(255, 255, 255, 0.10)',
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
  const { profile } = useOnboardingProfile();
  const [lastRead, setLastRead] = useLastRead();
  const { highlights, notes, reflections, insights } = useLibrary();
  const [checkIn, setCheckIn] = useState('');

  const firstName = profile?.name?.split(' ')[0] ?? 'friend';
  const day = dayOfYear(new Date());
  const verse = DAILY_VERSES[day % DAILY_VERSES.length];
  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];

  const activityTimestamps = useMemo(
    () => [...highlights, ...notes, ...reflections, ...insights].map(item => item.savedAt),
    [highlights, notes, reflections, insights],
  );
  const streak = useStreak(activityTimestamps);

  // The thread: the most recent saved verse, plus the places (book + chapter)
  // the reader keeps returning to. Hidden entirely for brand-new users — it is
  // the last, containerless module, so its absence costs the layout nothing.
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

  // Adaptive scale: short verses sing at near-display size, long ones drop to
  // a sturdier weight (300 Light optically thins when reversed out of the dark
  // plate, so the smallest tier steps up to Regular).
  const plainText = verse.text.replace(/~/g, '').replace(/\|/g, ' ');
  const tier = plainText.length <= 60 ? 'short' : plainText.length <= 110 ? 'mid' : 'long';
  const verseStyle =
    tier === 'short' ? styles.plateVerseShort : tier === 'mid' ? styles.plateVerseMid : styles.plateVerseLong;
  const verseEmStyle = tier === 'long' ? styles.plateVerseEmRegular : styles.plateVerseEmLight;
  const verseParts = useMemo(() => verse.text.replace(/\|/g, '\n').split('~'), [verse.text]);

  // ── Entrance choreography — one pass, no loops ─────────────────────────────
  const initial = entrancePlayed ? 1 : 0;
  const a0 = useSharedValue(initial); // greeting
  const a1 = useSharedValue(initial); // the plate
  const a2 = useSharedValue(initial); // reply card
  const a3 = useSharedValue(initial); // continue row
  const a4 = useSharedValue(initial); // thread
  const press = useSharedValue(0);

  useEffect(() => {
    if (entrancePlayed) return;
    entrancePlayed = true;
    a0.value = withTiming(1, { duration: 500, easing: EASE });
    a1.value = withDelay(60, withTiming(1, { duration: 700, easing: EASE }));
    a2.value = withDelay(200, withTiming(1, { duration: 550, easing: EASE }));
    a3.value = withDelay(300, withTiming(1, { duration: 550, easing: EASE }));
    a4.value = withDelay(380, withTiming(1, { duration: 550, easing: EASE }));
  }, [a0, a1, a2, a3, a4]);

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
            <Text style={[styles.streakGlyph, { color: p.accent }]}>◆</Text>
            <Text style={[styles.streakCount, { color: p.ink2 }]}>{streak}</Text>
          </Pressable>
        </Animated.View>

        {/* ── 2 · The plate: verse of the day on lacquered espresso ── */}
        <Animated.View style={[styles.plateZone, plateStyle]}>
          <View style={[styles.plateAmbient, { shadowColor: p.shadow, shadowOpacity: p.plateAmbient }]}>
            <View style={[styles.plateKey, { shadowColor: p.shadowDeep, shadowOpacity: p.plateKey }]}>
              <View style={[styles.plateContact, { shadowColor: p.shadowDeep, shadowOpacity: p.plateContact }]}>
                <Pressable
                  onPress={openVerse}
                  onPressIn={() => { press.value = withTiming(1, { duration: 120 }); }}
                  onPressOut={() => { press.value = withTiming(0, { duration: 220 }); }}
                >
                  <LinearGradient colors={p.plate} locations={[0, 0.55, 1]} style={styles.plate}>
                    {/* The one ornament — a single gilt tooling line. */}
                    <View style={[styles.giltFrame, { borderColor: p.giltFrame }]} pointerEvents="none" />
                    <Text style={[styles.plateEyebrow, { color: p.gilt }]}>VERSE OF THE DAY</Text>
                    <View style={styles.plateVerseZone}>
                      <Text style={[styles.plateVerse, verseStyle, { color: p.plateInk }]}>
                        {verseParts.map((part, i) =>
                          i % 2 === 1 ? (
                            <Text key={i} style={verseEmStyle}>{part}</Text>
                          ) : (
                            part
                          ),
                        )}
                      </Text>
                    </View>
                    <View style={styles.plateFoot}>
                      <View style={[styles.giltRule, { backgroundColor: p.giltRule }]} />
                      <Text style={[styles.plateRef, { color: p.gilt }]}>{verse.ref.toUpperCase()}</Text>
                      <Text style={[styles.plateAction, { color: p.plateAction }]}>Read in context &rarr;</Text>
                    </View>
                  </LinearGradient>
                </Pressable>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* ── 3 · The reflection card: an editorial check-in, quietly inviting.
             Eyebrow + accent tick, an italic field on a rule that arms terracotta,
             and a tint-pill action — the loud solid band is gone. ── */}
        <Animated.View style={[styles.cardZone, cardStyle]}>
          <View style={[styles.cardShadow, { shadowColor: p.shadow }]}>
            <View style={[styles.card, { backgroundColor: p.card }]}>
              <View style={styles.cardEyebrowRow}>
                <View style={[styles.cardTick, { backgroundColor: p.accent }]} />
                <Text style={[styles.cardEyebrow, { color: p.ink3 }]}>A MOMENT TO REFLECT</Text>
              </View>
              <View style={styles.cardFieldRow}>
                <TextInput
                  value={checkIn}
                  onChangeText={setCheckIn}
                  placeholder="What’s on your heart?"
                  placeholderTextColor={p.placeholder}
                  selectionColor={p.accent}
                  returnKeyType="done"
                  onSubmitEditing={beginReflection}
                  style={[styles.cardInput, { color: p.cardInk }]}
                />
                {/* The send fills solid terracotta once something is written. */}
                <Pressable
                  onPress={beginReflection}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.cardSend,
                    {
                      backgroundColor: checkIn.trim() ? p.accent : p.accentTint,
                      borderColor: p.accentBorder,
                      opacity: pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.cardSendArrow, { color: checkIn.trim() ? p.onAccent : p.accent }]}>&rarr;</Text>
                </Pressable>
              </View>
              {/* The rule arms terracotta once something is written. */}
              <View style={[styles.cardRule, { backgroundColor: checkIn.trim() ? p.accent : p.divider }]} />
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
                <Text style={[styles.continueSub, { color: p.ink3 }]}>Pick up where you left off</Text>
              </View>
              <Text style={[styles.continueChevron, { color: p.ink4 }]}>&rsaquo;</Text>
            </View>
          </Pressable>
        </Animated.View>

        {/* ── 5 · The thread: containerless editorial block ── */}
        {latestSave && (
          <Animated.View style={[styles.thread, threadStyle]}>
            <View style={[styles.threadMarginRule, { backgroundColor: p.threadRule }]} />
            <View style={styles.threadBody}>
              <Text style={[styles.threadEyebrow, { color: p.ink3 }]}>A THREAD WE NOTICED</Text>
              <Text style={[styles.threadQuote, { color: p.ink2 }]}>
                &ldquo;{threadQuote}&rdquo; stayed with you — {latestSave.bookName}{' '}
                {latestSave.chapter}:{latestSave.verse}.
              </Text>
              {places.length > 0 && (
                <Text style={styles.threadPlaces}>
                  {places.map((place, i) => (
                    <Text key={`${place.bookId}:${place.chapter}`}>
                      {i > 0 && <Text style={[styles.threadDot, { color: p.ink4 }]}>{'  ·  '}</Text>}
                      <Text
                        onPress={() => openPlace(place)}
                        suppressHighlighting
                        style={[styles.threadLink, { color: p.accent }]}
                      >
                        {place.bookName} {place.chapter}
                      </Text>
                    </Text>
                  ))}
                </Text>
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
    fontSize: 9,
    includeFontPadding: false,
  },
  streakCount: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    includeFontPadding: false,
  },

  // 2 · The plate — wider than the 24pt column on purpose, with the screen's
  // entire depth budget: ambient + key + tight contact, all warm.
  plateZone: {
    marginTop: 24,
    marginHorizontal: 16,
  },
  plateAmbient: {
    borderRadius: 26,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
  },
  plateKey: {
    borderRadius: 26,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  plateContact: {
    borderRadius: 26,
    shadowRadius: 2.5,
    shadowOffset: { width: 0, height: 1 },
  },
  plate: {
    borderRadius: 26,
    overflow: 'hidden',
    minHeight: 288,
    paddingTop: 26,
    paddingHorizontal: 30,
    paddingBottom: 22,
    alignItems: 'center',
  },
  giltFrame: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    bottom: 10,
    borderWidth: 1,
    borderRadius: 16,
  },
  // Centered tracked caps carry a trailing letterspace that drags the ink left
  // of true center — paddingLeft re-centers the glyphs optically.
  plateEyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 3,
    paddingLeft: 3,
  },
  plateVerseZone: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 16,
  },
  plateVerse: {
    textAlign: 'center',
    maxWidth: 286,
    includeFontPadding: false,
  },
  plateVerseShort: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 32,
    lineHeight: 43,
    letterSpacing: -0.5,
  },
  plateVerseMid: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 26,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  plateVerseLong: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 22,
    lineHeight: 31,
    letterSpacing: -0.1,
  },
  plateVerseEmLight: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  plateVerseEmRegular: {
    fontFamily: 'Newsreader_400Regular_Italic',
  },
  plateFoot: {
    alignItems: 'center',
  },
  giltRule: {
    width: 36,
    height: 1,
    borderRadius: 0.5,
  },
  plateRef: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 2.6,
    paddingLeft: 2.6,
    marginTop: 11,
  },
  plateAction: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14.5,
    lineHeight: 20,
    marginTop: 6,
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
    marginTop: 13,
  },
  cardInput: {
    flex: 1,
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
    marginTop: 14,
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
  continueSub: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13.5,
    lineHeight: 18,
    marginTop: 2,
  },
  continueChevron: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 22,
    includeFontPadding: false,
    marginRight: 2,
  },

  // 5 · The thread — no container, just a gilded margin rule and type
  thread: {
    marginTop: 24,
    marginHorizontal: 24,
    flexDirection: 'row',
  },
  threadMarginRule: {
    width: 2,
    alignSelf: 'stretch',
    borderRadius: 1,
    marginRight: 16,
  },
  threadBody: {
    flex: 1,
  },
  threadEyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.4,
  },
  threadQuote: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 17,
    lineHeight: 26,
    marginTop: 10,
  },
  threadPlaces: {
    marginTop: 12,
    lineHeight: 24,
  },
  threadDot: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 14.5,
  },
  threadLink: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 14.5,
  },
});
