import { useEffect, useMemo, useRef, useState } from 'react';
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
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  NEED_LABELS,
  saveOnboardingProfile,
  type CurrentNeed,
  type ExperienceLevel,
  type ExplanationStyle,
  type JoinReason,
  type ReadingGoal,
} from '@/lib/useOnboardingProfile';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../assets/images/home-parchment-bg.png');
const EASE = { duration: 520, easing: Easing.out(Easing.cubic) };
const TOTAL_STEPS = 8;

type Choice<T extends string> = { value: T; inline: string };

const REASON_CHOICES: Choice<JoinReason>[] = [
  { value: 'understand', inline: 'understand the Bible' },
  { value: 'closer', inline: 'grow closer to God' },
  { value: 'habit', inline: 'build a daily habit' },
  { value: 'guidance', inline: 'find guidance' },
  { value: 'deeper', inline: 'go deeper in faith' },
];

const EXPERIENCE_CHOICES: Choice<ExperienceLevel>[] = [
  { value: 'new', inline: "I'm brand new to it" },
  { value: 'some', inline: 'I know a little' },
  { value: 'sometimes', inline: 'I read it sometimes' },
  { value: 'regularly', inline: 'I read it regularly' },
];

const NEED_CHOICES: Choice<CurrentNeed>[] = [
  { value: 'anxiety', inline: 'anxiety' },
  { value: 'purpose', inline: 'purpose' },
  { value: 'discipline', inline: 'discipline' },
  { value: 'doubt', inline: 'doubt' },
  { value: 'relationships', inline: 'relationships' },
  { value: 'forgiveness', inline: 'forgiveness' },
  { value: 'consistency', inline: 'consistency' },
];

const STYLE_CHOICES: Choice<ExplanationStyle>[] = [
  { value: 'simple', inline: 'keep it simple' },
  { value: 'practical', inline: 'make it practical' },
  { value: 'deep', inline: 'go deep, but clear' },
  { value: 'devotional', inline: 'keep it devotional' },
  { value: 'direct', inline: 'be direct with me' },
];

const GOAL_CHOICES: Choice<ReadingGoal>[] = [
  { value: '2min', inline: 'a couple of minutes' },
  { value: '5min', inline: 'about five minutes' },
  { value: '10min', inline: 'around ten minutes' },
  { value: '15min', inline: 'fifteen or more' },
];

const GOAL_SHORT: Record<ReadingGoal, string> = {
  '2min': 'two minutes',
  '5min': 'five minutes',
  '10min': 'ten minutes',
  '15min': 'fifteen-plus minutes',
};

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.32)',
    border: 'rgba(74, 52, 32, 0.12)',
    rule: 'rgba(120, 92, 60, 0.13)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentTint: 'rgba(181, 98, 46, 0.10)',
  },
  dark: {
    bg: '#0A0B0D',
    overlay: 'transparent',
    border: 'rgba(255, 255, 255, 0.12)',
    rule: 'rgba(255, 255, 255, 0.10)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentTint: 'rgba(206, 123, 69, 0.14)',
  },
} as const;

type Pal = (typeof palette)[keyof typeof palette];

const EYEBROWS = [
  'WELCOME TO SELAH',
  'INTRODUCTIONS',
  "WHY YOU'RE HERE",
  "WHERE YOU'RE STARTING",
  'WHAT YOU CARRY',
  "HOW I'LL EXPLAIN",
  'YOUR DAILY RHYTHM',
  "YOU'RE READY",
];

function joinNatural(items: string[]): string {
  if (items.length <= 1) return items.join('');
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export default function OnboardingScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [reason, setReason] = useState<JoinReason | null>(null);
  const [experience, setExperience] = useState<ExperienceLevel | null>(null);
  const [needs, setNeeds] = useState<CurrentNeed[]>([]);
  const [style, setStyle] = useState<ExplanationStyle | null>(null);
  const [goal, setGoal] = useState<ReadingGoal | null>(null);
  const [saving, setSaving] = useState(false);

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entry = useSharedValue(1);

  // Footer (a manual button) shows only on steps without auto-advance.
  const footerStep = step === 0 || step === 1 || step === 4 || step === 7;
  const canContinue = useMemo(() => {
    if (step === 1) return name.trim().length >= 2;
    if (step === 4) return needs.length > 0;
    return true;
  }, [name, needs.length, step]);

  useEffect(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, []);

  useEffect(() => {
    entry.value = 0;
    entry.value = withTiming(1, EASE);
  }, [entry, step]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: entry.value,
    transform: [{ translateY: (1 - entry.value) * 14 }],
  }));

  function advance() {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    setStep(s => Math.min(s + 1, TOTAL_STEPS - 1));
  }

  function goNext() {
    if (!canContinue || saving) return;
    Haptics.selectionAsync();
    if (step < TOTAL_STEPS - 1) {
      advance();
      return;
    }
    complete();
  }

  function goBack() {
    if (step === 0 || saving) return;
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    Haptics.selectionAsync();
    setStep(s => s - 1);
  }

  // Single-select: register the answer, then drift to the next step so it
  // feels like Selah is listening and moving the conversation along.
  function selectSingle<T extends string>(setter: (v: T) => void, value: T) {
    Haptics.selectionAsync();
    setter(value);
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(advance, 280);
  }

  function toggleNeed(value: CurrentNeed) {
    Haptics.selectionAsync();
    setNeeds(prev => {
      if (prev.includes(value)) return prev.filter(item => item !== value);
      if (prev.length >= 3) return prev;
      return [...prev, value];
    });
  }

  async function complete() {
    if (!reason || !experience || !style || !goal || needs.length === 0) return;
    setSaving(true);
    try {
      await saveOnboardingProfile({ name, reason, experience, needs, style, goal });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } finally {
      setSaving(false);
    }
  }

  const closingLine = useMemo(() => {
    if (!style || !goal || needs.length === 0) return '';
    const needText = joinNatural(needs.map(n => NEED_LABELS[n].toLowerCase()));
    const styleInline = STYLE_CHOICES.find(c => c.value === style)!.inline;
    return `We'll ${styleInline}, about ${GOAL_SHORT[goal]} a day, with an eye toward ${needText}.`;
  }, [goal, needs, style]);

  const progress = (step + 1) / TOTAL_STEPS;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: p.bg }]}
    >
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

      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={goBack}
          disabled={step === 0 || saving}
          hitSlop={10}
          style={[styles.backButton, { opacity: step === 0 ? 0 : 1 }]}
        >
          <Ionicons name="chevron-back" size={22} color={p.ink3} />
        </Pressable>
        <View style={[styles.progressTrack, { backgroundColor: p.rule }]}>
          <View style={[styles.progressFill, { backgroundColor: p.accent, width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
      >
        <Animated.View style={animatedStyle}>
          <View style={styles.datelineRow}>
            <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.dateline, { color: p.ink4 }]}>{EYEBROWS[step]}</Text>
          </View>

          {step === 0 && (
            <View>
              <View style={[styles.mark, { borderColor: p.border }]}>
                <Text style={[styles.markText, { color: p.accent }]}>S</Text>
              </View>
              <Text style={[styles.headline, { color: p.ink }]}>Scripture, slowed down.</Text>
              <Text style={[styles.lead, { color: p.ink2 }]}>
                Selah helps you read the Bible a little each day, ask it honest questions, and return to
                the words that stay with you.
              </Text>
            </View>
          )}

          {step === 1 && (
            <View>
              <Text style={[styles.prompt, { color: p.ink }]}>First — what may I call you?</Text>
              <View style={styles.nameWrap}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="your name"
                  placeholderTextColor={p.ink4}
                  selectionColor={p.accent}
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={goNext}
                  style={[styles.nameInput, { color: p.ink }]}
                />
                <View style={[styles.nameRule, { backgroundColor: name.trim() ? p.accent : p.rule }]} />
              </View>
            </View>
          )}

          {step === 2 && (
            <ChoiceStep
              p={p}
              prompt="What brings you here?"
              choices={REASON_CHOICES}
              isSelected={v => reason === v}
              onSelect={v => selectSingle(setReason, v)}
            />
          )}

          {step === 3 && (
            <ChoiceStep
              p={p}
              prompt="How well do you know the Bible?"
              choices={EXPERIENCE_CHOICES}
              isSelected={v => experience === v}
              onSelect={v => selectSingle(setExperience, v)}
            />
          )}

          {step === 4 && (
            <ChoiceStep
              p={p}
              prompt="What are you carrying right now?"
              helper={`Choose what's on your heart — up to three.  ${needs.length}/3`}
              choices={NEED_CHOICES}
              multi
              isSelected={v => needs.includes(v)}
              onSelect={toggleNeed}
            />
          )}

          {step === 5 && (
            <ChoiceStep
              p={p}
              prompt="When something is unclear, how should I explain it?"
              choices={STYLE_CHOICES}
              isSelected={v => style === v}
              onSelect={v => selectSingle(setStyle, v)}
            />
          )}

          {step === 6 && (
            <ChoiceStep
              p={p}
              prompt="How much time feels right each day?"
              choices={GOAL_CHOICES}
              isSelected={v => goal === v}
              onSelect={v => selectSingle(setGoal, v)}
            />
          )}

          {step === 7 && (
            <View>
              <Text style={[styles.prompt, { color: p.ink }]}>{name.trim()}, Selah is ready.</Text>
              <Text style={[styles.lead, { color: p.ink2 }]}>{closingLine}</Text>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {footerStep && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
          <Pressable
            disabled={!canContinue || saving}
            onPress={goNext}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: p.accent,
                opacity: !canContinue || saving ? 0.4 : pressed ? 0.72 : 1,
              },
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {step === 0 ? 'Begin' : step === 7 ? (saving ? 'Preparing Selah…' : 'Enter Selah') : 'Continue'}
            </Text>
            <Ionicons name="arrow-forward" size={17} color="#FFF9F1" />
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

function ChoiceStep<T extends string>({
  p,
  prompt,
  helper,
  choices,
  isSelected,
  onSelect,
  multi,
}: {
  p: Pal;
  prompt: string;
  helper?: string;
  choices: Choice<T>[];
  isSelected: (value: T) => boolean;
  onSelect: (value: T) => void;
  multi?: boolean;
}) {
  return (
    <View>
      <Text style={[styles.prompt, { color: p.ink }]}>{prompt}</Text>
      {helper ? <Text style={[styles.helper, { color: p.ink4 }]}>{helper}</Text> : null}
      <View style={styles.choiceList}>
        {choices.map(choice => {
          const selected = isSelected(choice.value);
          return (
            <Pressable key={choice.value} onPress={() => onSelect(choice.value)} style={styles.choiceRow}>
              <View
                style={[
                  styles.choiceTick,
                  { backgroundColor: selected ? p.accent : p.border, width: selected ? 22 : 10 },
                ]}
              />
              <Text style={[styles.choiceText, { color: selected ? p.accent : p.ink2 }]}>
                {choice.inline}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {multi ? <View style={{ height: 8 }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  backButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: 2,
    borderRadius: 1,
  },
  content: {
    paddingHorizontal: 28,
    paddingTop: 44,
    flexGrow: 1,
  },
  datelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 22,
  },
  datelineTick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  dateline: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.4,
  },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },
  markText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 42,
    includeFontPadding: false,
  },
  headline: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 40,
    lineHeight: 47,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  prompt: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 33,
    lineHeight: 43,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  lead: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 28,
    marginTop: 20,
  },
  helper: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 14,
  },
  nameWrap: {
    marginTop: 30,
  },
  nameInput: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 34,
    lineHeight: 42,
    letterSpacing: -0.4,
    padding: 0,
    paddingBottom: 10,
  },
  nameRule: {
    height: 1.5,
    borderRadius: 1,
  },
  choiceList: {
    marginTop: 30,
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 13,
  },
  choiceTick: {
    height: 1.5,
    borderRadius: 1,
  },
  choiceText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.2,
    flex: 1,
  },
  footer: {
    paddingHorizontal: 28,
    paddingTop: 12,
  },
  primaryButton: {
    minHeight: 56,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: '#FFF9F1',
    fontFamily: 'Newsreader_600SemiBold',
    fontSize: 17,
  },
});
