import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { fetchChapter } from '@/lib/bibleApi';
import { explainBiblePassage, generateBibleReflectionQuestions } from '@/lib/bibleExplain';
import { generateQuickPrayer } from '@/lib/quickPrayer';
import { useJourney } from '@/lib/useJourney';
import { useLibrary } from '@/lib/useLibrary';
import { dayReference, type JourneyDay } from '@/lib/journey/types';
import { setVerseTarget } from '@/lib/verseTarget';
import { useLastRead } from '@/lib/useLastRead';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.22)',
    card: 'rgba(255, 251, 244, 0.62)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    divider: 'rgba(74, 52, 32, 0.10)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentPressed: '#A4551F',
    onAccent: '#FBF6EE',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.30)',
    shadow: '#3A2716',
    placeholder: '#968675',
  },
  dark: {
    bg: '#0A0B0D',
    overlay: 'transparent',
    card: 'rgba(255, 255, 255, 0.06)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    divider: 'rgba(255, 255, 255, 0.10)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentPressed: '#B96834',
    onAccent: '#23170C',
    accentTint: 'rgba(206, 123, 69, 0.13)',
    accentBorder: 'rgba(206, 123, 69, 0.34)',
    shadow: '#000000',
    placeholder: '#9A9791',
  },
} as const;

type Verse = { verse: number; text: string };

export default function JourneyDayScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ day: string }>();
  const dayIndex = Number(params.day);

  const { active, loading: journeyLoading, markDayComplete, setDayExplanation, saveDayReflection } = useJourney();
  const { saveReflection } = useLibrary();
  const [, setLastRead] = useLastRead();

  const journey = active;
  const day: JourneyDay | undefined = journey?.days[dayIndex];

  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [passageError, setPassageError] = useState<string | null>(null);

  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const reference = day ? dayReference(day) : '';
  const passageText = useMemo(
    () => (verses ? verses.map(v => `${v.verse}. ${v.text.trim()}`).join('\n') : ''),
    [verses],
  );

  // Focused reading — hide the tab bar while inside a day.
  useEffect(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    return () => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    };
  }, []);

  // Fetch the chapter and slice the focused passage.
  useEffect(() => {
    if (!day || !journey) return;
    let cancelled = false;
    setVerses(null);
    setPassageError(null);
    (async () => {
      try {
        const chapter = await fetchChapter(day.bookId, day.chapter, journey.translation);
        if (cancelled) return;
        const sliced = chapter.verses.filter(
          v => v.verse >= day.verseStart && (day.verseEnd == null || v.verse <= day.verseEnd),
        );
        setVerses(sliced.length ? sliced : chapter.verses);
      } catch {
        if (!cancelled) setPassageError('Couldn’t load this passage. Check your connection and try again.');
      }
    })();
    return () => { cancelled = true; };
  }, [day, journey]);

  const runExplain = useCallback(async () => {
    if (!day || !journey || !passageText || explaining) return;
    setExplainError(null);
    setExplaining(true);
    try {
      const text = await explainBiblePassage({
        kind: day.verseEnd == null && day.verseStart <= 1 ? 'chapter' : 'verse',
        reference,
        passageText,
        translation: journey.translation,
      });
      setDayExplanation(dayIndex, text);
    } catch (e) {
      setExplainError(e instanceof Error ? e.message : 'Couldn’t write the explanation. Please try again.');
    } finally {
      setExplaining(false);
    }
  }, [day, journey, passageText, explaining, reference, setDayExplanation, dayIndex]);

  // Generate the explanation automatically the first time the passage is ready.
  useEffect(() => {
    if (day && !day.explanation && passageText && !explaining && !explainError) {
      runExplain();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passageText, day?.explanation]);

  function openInReader() {
    if (!day) return;
    Haptics.selectionAsync();
    setVerseTarget(day.verseStart, day.verseEnd);
    setLastRead({ bookId: day.bookId, chapter: day.chapter });
    router.replace('/(tabs)/bible');
  }

  function complete() {
    if (!day) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    markDayComplete(dayIndex);
    router.back();
  }

  if (journeyLoading && !journey) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bg }]}>
        <ActivityIndicator size="small" color={p.accent} />
      </View>
    );
  }

  if (!journey || !day) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: p.bg }]}>
        <Text style={[styles.missing, { color: p.ink2 }]}>This day isn’t available.</Text>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.missingBack}>
          <Text style={[styles.missingBackText, { color: p.accent }]}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'dark' ? (
        <LinearGradient colors={['#151515', '#101112', '#0A0B0D']} locations={[0, 0.46, 1]} style={StyleSheet.absoluteFillObject} />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.overlay }]} />
        </>
      )}

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={p.ink2} />
        </Pressable>
        <Pressable onPress={openInReader} hitSlop={12} style={styles.readerLink}>
          <Ionicons name="book-outline" size={15} color={p.ink3} />
          <Text style={[styles.readerLinkText, { color: p.ink3 }]}>Reader</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <Text style={[styles.kicker, { color: p.ink4 }]}>
          DAY {dayIndex + 1} OF {journey.days.length} · {journey.title.toUpperCase()}
        </Text>
        <Text style={[styles.theme, { color: p.ink }]}>{day.theme}</Text>
        <Text style={[styles.reference, { color: p.accent }]}>{reference}</Text>

        {/* Passage */}
        <View style={[styles.passageCard, { backgroundColor: p.card, borderColor: p.cardBorder, shadowColor: p.shadow }]}>
          {passageError ? (
            <Text style={[styles.passageError, { color: p.ink2 }]}>{passageError}</Text>
          ) : !verses ? (
            <ActivityIndicator size="small" color={p.accent} style={{ marginVertical: 24 }} />
          ) : (
            <Text style={[styles.passage, { color: p.ink }]}>
              {verses.map(v => (
                <Text key={v.verse}>
                  <Text style={[styles.verseNum, { color: p.accent }]}>{v.verse} </Text>
                  {v.text.trim().replace(/\s*\n\s*/g, ' ')}{'  '}
                </Text>
              ))}
            </Text>
          )}
        </View>

        {/* Explanation */}
        <ExplanationBlock
          p={p}
          loading={explaining}
          text={day.explanation}
          error={explainError}
          onRetry={runExplain}
        />

        {/* Optional Reflect */}
        <ReflectBlock
          p={p}
          reference={reference}
          passageText={passageText}
          translation={journey.translation}
          existing={day.reflection}
          onSave={(questions, answers) => {
            saveDayReflection(dayIndex, questions, answers);
            saveReflection({
              bookId: day.bookId,
              bookName: day.bookName,
              chapter: day.chapter,
              chapterText: passageText,
              questions,
              answers,
              translation: journey.translation,
            });
          }}
        />

        {/* Optional Pray */}
        <PrayBlock p={p} theme={day.theme} reference={reference} />

        {/* Complete */}
        <Pressable
          onPress={complete}
          style={({ pressed }) => [
            styles.completeBtn,
            { backgroundColor: pressed ? p.accentPressed : p.accent, shadowColor: p.accent },
          ]}
        >
          <Ionicons name="checkmark" size={18} color={p.onAccent} />
          <Text style={[styles.completeText, { color: p.onAccent }]}>
            {day.completed ? 'Completed' : 'Mark day complete'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

type Pal = (typeof palette)[keyof typeof palette];

function SectionLabel({ p, label }: { p: Pal; label: string }) {
  return (
    <View style={styles.eyebrowRow}>
      <View style={[styles.tick, { backgroundColor: p.accent }]} />
      <Text style={[styles.eyebrow, { color: p.ink3 }]}>{label}</Text>
    </View>
  );
}

function ExplanationBlock({
  p,
  loading,
  text,
  error,
  onRetry,
}: {
  p: Pal;
  loading: boolean;
  text?: string;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <View style={[styles.block, { borderColor: p.cardBorder }]}>
      <SectionLabel p={p} label="WHAT THIS MEANS" />
      {text ? (
        <Text style={[styles.explanation, { color: p.ink2 }]}>{text}</Text>
      ) : loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={p.accent} />
          <Text style={[styles.loadingText, { color: p.ink3 }]}>Reading it closely…</Text>
        </View>
      ) : error ? (
        <View>
          <Text style={[styles.blockError, { color: p.ink2 }]}>{error}</Text>
          <Pressable onPress={onRetry} hitSlop={8} style={styles.retry}>
            <Text style={[styles.retryText, { color: p.accent }]}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function ReflectBlock({
  p,
  reference,
  passageText,
  translation,
  existing,
  onSave,
}: {
  p: Pal;
  reference: string;
  passageText: string;
  translation: string;
  existing?: { questions: string[]; answers: string[] };
  onSave: (questions: string[], answers: string[]) => void;
}) {
  const [open, setOpen] = useState(!!existing);
  const [questions, setQuestions] = useState<string[]>(existing?.questions ?? []);
  const [answers, setAnswers] = useState<string[]>(existing?.answers ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function begin() {
    Haptics.selectionAsync();
    setOpen(true);
    if (questions.length) return;
    setLoading(true);
    setError(null);
    try {
      const qs = await generateBibleReflectionQuestions({
        reference,
        passageText,
        translation: translation as never,
      });
      setQuestions(qs);
      setAnswers(qs.map(() => ''));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t create reflection questions. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function save() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSave(questions, answers.map(a => a.trim()));
    setSaved(true);
  }

  if (!open) {
    return (
      <Pressable
        onPress={begin}
        style={({ pressed }) => [styles.optionRow, { borderColor: p.cardBorder, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="heart-outline" size={17} color={p.accent} />
        <Text style={[styles.optionText, { color: p.ink }]}>Reflect on this</Text>
        <Ionicons name="chevron-forward" size={16} color={p.ink4} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.block, { borderColor: p.cardBorder }]}>
      <SectionLabel p={p} label="REFLECT" />
      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={p.accent} />
          <Text style={[styles.loadingText, { color: p.ink3 }]}>Shaping questions…</Text>
        </View>
      ) : error ? (
        <View>
          <Text style={[styles.blockError, { color: p.ink2 }]}>{error}</Text>
          <Pressable onPress={begin} hitSlop={8} style={styles.retry}>
            <Text style={[styles.retryText, { color: p.accent }]}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {questions.map((q, i) => (
            <View key={i} style={styles.reflectItem}>
              <Text style={[styles.reflectQuestion, { color: p.ink }]}>{q}</Text>
              <TextInput
                value={answers[i] ?? ''}
                onChangeText={t => setAnswers(prev => { const n = [...prev]; n[i] = t; return n; })}
                placeholder="Write your response…"
                placeholderTextColor={p.placeholder}
                selectionColor={p.accent}
                multiline
                onFocus={() => setSaved(false)}
                style={[styles.reflectInput, { color: p.ink, backgroundColor: p.accentTint, borderColor: p.cardBorder }]}
                textAlignVertical="top"
              />
            </View>
          ))}
          {questions.length > 0 && (
            <Pressable
              onPress={save}
              style={({ pressed }) => [styles.saveReflect, { backgroundColor: p.accentTint, borderColor: p.accentBorder, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.saveReflectText, { color: p.accent }]}>
                {saved ? 'Saved to Library ✓' : 'Save reflection'}
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

function PrayBlock({ p, theme, reference }: { p: Pal; theme: string; reference: string }) {
  const [open, setOpen] = useState(false);
  const [prayer, setPrayer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pray() {
    Haptics.selectionAsync();
    setOpen(true);
    if (prayer || loading) return;
    setLoading(true);
    setError(null);
    try {
      const result = await generateQuickPrayer(`Help me take this to heart: ${theme} (${reference}).`);
      setPrayer(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t write a prayer right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <Pressable
        onPress={pray}
        style={({ pressed }) => [styles.optionRow, { borderColor: p.cardBorder, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="leaf-outline" size={17} color={p.accent} />
        <Text style={[styles.optionText, { color: p.ink }]}>Pray about this</Text>
        <Ionicons name="chevron-forward" size={16} color={p.ink4} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.block, { borderColor: p.cardBorder }]}>
      <SectionLabel p={p} label="A PRAYER" />
      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={p.accent} />
          <Text style={[styles.loadingText, { color: p.ink3 }]}>Writing a prayer…</Text>
        </View>
      ) : error ? (
        <View>
          <Text style={[styles.blockError, { color: p.ink2 }]}>{error}</Text>
          <Pressable onPress={pray} hitSlop={8} style={styles.retry}>
            <Text style={[styles.retryText, { color: p.accent }]}>Try again</Text>
          </Pressable>
        </View>
      ) : prayer ? (
        <Text style={[styles.prayer, { color: p.ink2 }]}>{prayer}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  missing: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18 },
  missingBack: {},
  missingBackText: { fontFamily: 'Newsreader_500Medium', fontSize: 16 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  readerLink: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, height: 36 },
  readerLinkText: { fontFamily: 'Newsreader_500Medium', fontSize: 13, letterSpacing: 0.4 },

  content: { paddingHorizontal: 24, paddingTop: 8 },
  kicker: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2,
  },
  theme: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.6,
    marginTop: 12,
    includeFontPadding: false,
  },
  reference: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 14,
    letterSpacing: 1.2,
    marginTop: 10,
  },

  passageCard: {
    marginTop: 22,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingVertical: 18,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  passage: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19,
    lineHeight: 31,
  },
  verseNum: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 12,
  },
  passageError: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 16,
    lineHeight: 24,
  },

  block: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tick: { width: 16, height: 1.5, borderRadius: 1 },
  eyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  explanation: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 28,
    marginTop: 14,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  loadingText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15 },
  blockError: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, lineHeight: 22, marginTop: 14 },
  retry: { marginTop: 10 },
  retryText: { fontFamily: 'Newsreader_500Medium', fontSize: 15 },

  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  optionText: { flex: 1, fontFamily: 'Newsreader_400Regular', fontSize: 19, letterSpacing: 0.1 },

  reflectItem: { marginTop: 16 },
  reflectQuestion: { fontFamily: 'Newsreader_500Medium', fontSize: 17, lineHeight: 25 },
  reflectInput: {
    minHeight: 84,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  saveReflect: {
    alignSelf: 'flex-start',
    marginTop: 16,
    paddingHorizontal: 18,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveReflectText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, letterSpacing: 0.2 },
  prayer: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18, lineHeight: 29, marginTop: 14 },

  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 54,
    borderRadius: 27,
    marginTop: 30,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  completeText: { fontFamily: 'Newsreader_500Medium', fontSize: 16, letterSpacing: 0.2, includeFontPadding: false },
});
