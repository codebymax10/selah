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
  { text: "It is of the Lord's mercies that we are not consumed; his compassions fail not. They are new every morning.", ref: 'Lamentations 3:22–23' },
  { text: 'For I know the thoughts that I think toward you, saith the Lord, thoughts of peace, and not of evil, to give you a future and a hope.', ref: 'Jeremiah 29:11' },
  { text: 'This is the day which the Lord hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24' },
  { text: 'Be still, and know that I am God.', ref: 'Psalm 46:10' },
];

const REFLECTION_LETTERS: { keys: string[]; paragraphs: string[] }[] = [
  {
    keys: ['anxiety', 'anxious', 'worry', 'worried', 'fear', 'afraid', 'peace'],
    paragraphs: [
      'You have been sitting with fear lately, and that takes more courage than it looks. The passages you keep returning to say something about where your heart is pressing.',
      'In the twenty-third Psalm, the shepherd does not ask the sheep to be unafraid. He simply walks ahead into the valley. The presence comes before the peace.',
      'Today, let the practice be smaller: notice one moment where you can stop managing and simply be accompanied.',
    ],
  },
  {
    keys: ['strength', 'strong', 'weary', 'tired', 'courage', 'endure'],
    paragraphs: [
      'Your library is circling endurance — passages about holding on, about the next step when the last one cost something.',
      'There is a difference between the strength that grinds and the strength that is given. Read slowly today and notice where the command is small, even when the outcome is large.',
      'The invitation is not to do more. It is to be held while you do what is already in front of you.',
    ],
  },
  {
    keys: ['hope', 'future', 'promise', 'mercy', 'grace'],
    paragraphs: [
      'Your saved passages point toward mercy and promise — "new every morning" keeps appearing in what you save. That is not decoration. It is a discipline.',
      'Let today be less about forcing certainty and more about receiving grace. The future is not yours to secure. It is yours to walk into.',
      'Open your hands a little today. Not in defeat — in readiness.',
    ],
  },
];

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

function getDayPart(): string {
  const h = new Date().getHours();
  if (h < 5) return 'before sunrise';
  if (h < 12) return 'this morning';
  if (h < 17) return 'this afternoon';
  return 'this evening';
}

function getCheckinQuestion(): string {
  const h = new Date().getHours();
  if (h < 12) return 'How is your soul this morning?';
  if (h < 17) return 'How is your soul this afternoon?';
  return 'How is your soul this evening?';
}

function toRoman(n: number): string {
  const vals = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const syms = ['m', 'cm', 'd', 'cd', 'c', 'xc', 'l', 'xl', 'x', 'ix', 'v', 'iv', 'i'];
  let result = '';
  for (let i = 0; i < vals.length; i++) {
    while (n >= vals[i]) { result += syms[i]; n -= vals[i]; }
  }
  return result;
}

const EASE = { duration: 680, easing: Easing.out(Easing.cubic) };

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
  const [checkinText, setCheckinText] = useState(loadCheckinDraft);

  const book = BIBLE_BOOKS.find(b => b.id === lastRead.bookId) ?? BIBLE_BOOKS[0];
  const verse = DAILY_VERSES[getDayOfYear() % DAILY_VERSES.length];
  const progress = Math.min(lastRead.chapter / book.chapters, 1);

  const reflectionParagraphs = useMemo(() => {
    const savedText = [
      ...highlights.map(h => h.verseText),
      ...notes.map(n => `${n.verseText} ${n.noteText}`),
    ].join(' ').toLowerCase();

    if (!savedText.trim()) {
      return [
        `Sit with ${verse.ref} today. Notice the word or phrase your attention keeps returning to.`,
        `That word is not accidental. Something in you chose it. Stay there a little longer than feels comfortable, and carry it into one ordinary moment ${getDayPart()}.`,
        'There is nowhere you need to be before you are welcome here.',
      ];
    }

    return (
      REFLECTION_LETTERS.find(item => item.keys.some(key => savedText.includes(key)))?.paragraphs ?? [
        'Your recent passages are forming a pattern. Read them together and ask what keeps repeating — with patience.',
        `In ${book.name}, the thread you are following today may be the same one that has been following you. Pay attention to what surprises you.`,
        'Let what you have already saved do some of the work today.',
      ]
    );
  }, [highlights, notes, verse.ref, book.name]);

  // entry animations
  const a0 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);
  const a4 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(0, withTiming(1, EASE));
    a2.value = withDelay(200, withTiming(1, EASE));
    a3.value = withDelay(300, withTiming(1, EASE));
    a4.value = withDelay(400, withTiming(1, EASE));
  }, [a0, a2, a3, a4]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 14 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 14 }] }));
  const s4 = useAnimatedStyle(() => ({ opacity: a4.value, transform: [{ translateY: (1 - a4.value) * 14 }] }));

  const handleCheckinChange = (text: string) => {
    setCheckinText(text);
    persistCheckinDraft(text);
  };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#1A1612', '#131110', '#0E0C0B']}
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
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 110 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Greeting ── */}
        <Animated.View style={[styles.greeting, s0]}>
          <Text style={[styles.greetingLine, { color: p.ink }]}>
            {getGreeting()}, Maksim.
          </Text>
          <View style={styles.greetingMeta}>
            <Text style={[styles.greetingStreakNum, { color: p.accent }]}>{getDayOfYear()}</Text>
            <Text style={[styles.greetingMetaText, { color: p.ink4 }]}> days returning</Text>
            <View style={[styles.metaDot, { backgroundColor: p.ink4 }]} />
            <Text style={[styles.greetingMetaText, { color: p.ink4 }]}>
              ch. {lastRead.chapter} of {book.chapters} · {book.name}
            </Text>
          </View>
        </Animated.View>

        {/* ── Check-in ── */}
        <Animated.View style={[styles.section, s2]}>
          <View style={styles.cap}>
            <Text style={[styles.capText, { color: p.ink4 }]}>Check-in</Text>
            <View style={[styles.capLine, { backgroundColor: p.ruleSoft }]} />
          </View>
          <Text style={[styles.checkinQ, { color: p.ink }]}>{getCheckinQuestion()}</Text>
          <View
            style={[
              styles.checkinField,
              { borderBottomColor: p.ruleSoft },
            ]}
          >
            <TextInput
              style={[styles.checkinInput, { color: p.ink2 }]}
              value={checkinText}
              onChangeText={handleCheckinChange}
              placeholder="A few honest words..."
              placeholderTextColor={p.ink4}
              multiline
              textAlignVertical="top"
              selectionColor={p.accent}
              scrollEnabled={false}
            />
          </View>
        </Animated.View>

        {/* ── Reflection letter ── */}
        <Animated.View style={[styles.letterWrap, s3]}>
          <BlurView
            intensity={scheme === 'dark' ? 40 : 52}
            tint={scheme === 'dark' ? 'dark' : 'light'}
            style={[
              styles.letter,
              {
                borderColor: p.ruleWarm,
                shadowColor: scheme === 'dark' ? '#000' : '#6B4C30',
              },
            ]}
          >
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.paperWarm }]} />
            <View style={[styles.letterEdge, { backgroundColor: p.accent }]} />
            <View style={styles.letterHead}>
              <Text style={[styles.letterSalut, { color: p.ink2 }]}>A reflection, for you —</Text>
              <Text style={[styles.letterTime, { color: p.ink4 }]}>
                {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
              </Text>
            </View>
            {reflectionParagraphs.map((para, i) => (
              <Text key={i} style={[styles.letterPara, { color: p.ink }, i === 0 && styles.letterParaFirst]}>
                {para}
              </Text>
            ))}
            <Text style={[styles.letterSign, { color: p.accentDeep }]}>— with you, Selah</Text>
            <View style={[styles.letterActions, { borderTopColor: p.ruleWarm }]}>
              <Pressable style={({ pressed }) => [styles.letterBtn, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.letterBtnText, { color: p.accent }]}>Reply</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.letterBtn, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.letterBtnText, { color: p.ink3 }]}>Save</Text>
              </Pressable>
              <View style={styles.letterBtnSpacer} />
              <Pressable style={({ pressed }) => [styles.letterBtn, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.letterBtnText, { color: p.ink3 }]}>New</Text>
              </Pressable>
            </View>
          </BlurView>
        </Animated.View>

        {/* ── Continue reading ── */}
        <Animated.View style={[styles.section, styles.readingSection, s3]}>
          <View style={styles.cap}>
            <Text style={[styles.capText, { color: p.ink4 }]}>Continue reading</Text>
            <View style={[styles.capLine, { backgroundColor: p.ruleSoft }]} />
          </View>
          <Pressable
            onPress={() => router.push('/(tabs)/bible')}
            style={({ pressed }) => [styles.readingPressable, { opacity: pressed ? 0.72 : 1 }]}
          >
            <View style={styles.readingRow1}>
              <Text style={[styles.readingTitle, { color: p.ink }]}>
                {book.name}{' '}
                <Text style={[styles.readingChapter, { color: p.ink3 }]}>{toRoman(lastRead.chapter)}.</Text>
              </Text>
              <Text style={[styles.readingDay, { color: p.ink3 }]}>
                ch. {lastRead.chapter} of {book.chapters}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: p.ruleSoft }]}>
              <View style={[styles.progressFill, { backgroundColor: p.accent, width: `${Math.max(3, Math.round(progress * 100))}%` as any }]} />
              <View style={[styles.progressDot, {
                backgroundColor: p.accent,
                left: `${Math.max(3, Math.round(progress * 100))}%` as any,
              }]} />
            </View>
            <View style={styles.readingRow2}>
              <Text style={[styles.readingMeta, { color: p.ink4 }]}>
                {lastRead.chapter} of {book.chapters} chapters
              </Text>
              <Text style={[styles.readingResume, { color: p.accent }]}>
                Resume{' '}
                <Text style={styles.readingArrow}>→</Text>
              </Text>
            </View>
          </Pressable>
        </Animated.View>

        {/* ── Verse of the day ── */}
        <Animated.View style={[styles.verseSection, s4]}>
          <View style={[styles.verseCap]}>
            <View style={[styles.verseCapRule, { backgroundColor: p.ruleSoft }]} />
            <Text style={[styles.verseCapText, { color: p.ink3 }]}>Verse of the day</Text>
            <View style={[styles.verseCapRule, { backgroundColor: p.ruleSoft }]} />
          </View>
          <Text style={[styles.verseQuote, { color: p.ink2 }]}>
            {verse.text}
          </Text>
          <Text style={[styles.verseRef, { color: p.ink3 }]}>
            {verse.ref.replace(':', ' : ')} · kjv
          </Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    bgOverlay: 'rgba(252, 247, 240, 0.28)',
    paperWarm: 'rgba(255, 251, 242, 0.52)',
    ink: '#38291E',
    ink2: '#574838',
    ink3: '#786458',
    ink4: '#9C8B7E',
    accent: '#B5622E',
    accentDeep: '#9A5026',
    rule: '#CABFAE',
    ruleSoft: '#DDD5C8',
    ruleWarm: 'rgba(160, 130, 100, 0.28)',
  },
  dark: {
    bg: '#0E0C0B',
    bgOverlay: 'transparent',
    paperWarm: 'rgba(220, 185, 140, 0.08)',
    ink: '#EDE4D6',
    ink2: '#CBBA9E',
    ink3: '#A8907A',
    ink4: '#8A7870',
    accent: '#C97848',
    accentDeep: '#B86030',
    rule: 'rgba(255,255,255,0.10)',
    ruleSoft: 'rgba(255,255,255,0.08)',
    ruleWarm: 'rgba(200, 148, 80, 0.18)',
  },
} as const;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 26,
  },

  // ── Masthead


  // ── Greeting
  greeting: {
    marginTop: 8,
    marginBottom: 4,
  },
  greetingLine: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 34,
    lineHeight: 36,
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  greetingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    flexWrap: 'wrap',
    gap: 0,
  },
  greetingStreakNum: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
  },
  greetingMetaText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    marginHorizontal: 10,
    opacity: 0.7,
  },

  // ── Section cap label
  section: {
    marginTop: 30,
  },
  cap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  capText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  capLine: {
    flex: 1,
    height: 1,
  },

  // ── Check-in
  checkinQ: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 26,
    lineHeight: 33,
    letterSpacing: -0.3,
    marginTop: 16,
    marginBottom: 18,
  },
  checkinField: {
    minHeight: 74,
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  checkinInput: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 20,
    lineHeight: 31,
    minHeight: 68,
    padding: 0,
  },

  // ── Reflection letter
  letterWrap: {
    marginTop: 40,
  },
  letter: {
    borderWidth: 1,
    borderLeftWidth: 0,
    borderRadius: 4,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    borderBottomLeftRadius: 12,
    paddingTop: 24,
    paddingRight: 24,
    paddingBottom: 20,
    paddingLeft: 28,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.10,
    shadowRadius: 28,
    elevation: 4,
  },
  letterEdge: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 12,
  },
  letterHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  letterSalut: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    letterSpacing: 0.1,
  },
  letterTime: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 9.5,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  letterParaFirst: {
    marginTop: 0,
  },
  letterPara: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 27,
    letterSpacing: 0.05,
    marginTop: 12,
  },
  letterSign: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.2,
    marginTop: 16,
  },
  letterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  letterBtn: {
    paddingVertical: 2,
  },
  letterBtnText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  letterBtnSpacer: {
    flex: 1,
  },

  // ── Continue reading
  readingSection: {
    marginTop: 52,
  },
  readingPressable: {
    marginTop: 14,
  },
  readingRow1: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  readingTitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  readingChapter: {
    fontFamily: 'Newsreader_400Regular_Italic',
  },
  readingDay: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13,
    flexShrink: 0,
  },
  progressTrack: {
    height: 1,
    marginTop: 18,
    position: 'relative',
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: -0.5,
    height: 2,
  },
  progressDot: {
    position: 'absolute',
    top: -2.5,
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: -3,
  },
  readingRow2: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  readingMeta: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 11,
    letterSpacing: 0.4,
  },
  readingResume: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  readingArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 14,
    letterSpacing: 0,
  },

  // ── Verse of the day
  verseSection: {
    marginTop: 8,
    marginBottom: 16,
    alignItems: 'center',
    paddingTop: 52,
  },
  verseCap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    width: '100%',
    justifyContent: 'center',
  },
  verseCapRule: {
    width: 28,
    height: 1,
    flexShrink: 0,
  },
  verseCapText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13,
    letterSpacing: 0.2,
  },
  verseQuote: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 21,
    lineHeight: 30,
    letterSpacing: 0.1,
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 14,
    maxWidth: 320,
  },
  verseRef: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13,
    letterSpacing: 0.3,
  },
});
