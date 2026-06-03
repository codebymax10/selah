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
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {
  EXPERIENCE_LABELS,
  NEED_LABELS,
  REASON_LABELS,
  saveOnboardingProfile,
  type CurrentNeed,
  type ExperienceLevel,
  type JoinReason,
} from '@/lib/useOnboardingProfile';
import { useGate } from '@/lib/GateContext';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../assets/images/home-parchment-bg.png');
const EASE = { duration: 520, easing: Easing.out(Easing.cubic) };
const TOTAL_STEPS = 6;
const BUILD_MS = 1500;

type Scheme = 'light' | 'dark';
type Choice<T extends string> = { value: T; inline: string };

// Step 1 — emotional reason (why they came)
const REASON_CHOICES: Choice<JoinReason>[] = [
  { value: 'understand', inline: 'I want to understand the Bible' },
  { value: 'closer', inline: 'I want to feel closer to God' },
  { value: 'habit', inline: 'I want to build a real habit' },
  { value: 'guidance', inline: "I'm looking for guidance" },
  { value: 'deeper', inline: 'I want to go deeper' },
];

// Step 2 — desired help (what they need most)
const NEED_CHOICES: Choice<CurrentNeed>[] = [
  { value: 'anxiety', inline: 'Peace in anxiety' },
  { value: 'purpose', inline: 'A sense of purpose' },
  { value: 'discipline', inline: 'Self-discipline' },
  { value: 'doubt', inline: 'Room for doubt' },
  { value: 'relationships', inline: 'Help with relationships' },
  { value: 'forgiveness', inline: 'Forgiveness' },
  { value: 'consistency', inline: 'Consistency' },
];

// Step 3 — faith journey stage
const EXPERIENCE_CHOICES: Choice<ExperienceLevel>[] = [
  { value: 'new', inline: "I'm just starting out" },
  { value: 'some', inline: 'I know the basics' },
  { value: 'sometimes', inline: 'I read on and off' },
  { value: 'regularly', inline: 'I read regularly' },
];

// Personalization copy
const REASON_CLAUSE: Record<JoinReason, string> = {
  understand: 'understand the Bible',
  closer: 'feel closer to God',
  habit: 'build a lasting habit',
  guidance: 'find guidance',
  deeper: 'go deeper in faith',
};

const PACE_CLAUSE: Record<ExperienceLevel, string> = {
  new: "Since you're just beginning, we'll start gently and assume nothing.",
  some: "You already know the basics, so we'll build from there.",
  sometimes: "You read on and off — together we'll make it steady.",
  regularly: 'Scripture is familiar ground, so we can reach for depth.',
};

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.32)',
    border: 'rgba(74, 52, 32, 0.12)',
    rule: 'rgba(120, 92, 60, 0.13)',
    cardFill: 'rgba(255, 252, 247, 0.60)',
    cardBorder: 'rgba(74, 52, 32, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.34)',
    shadow: '#3A2716',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentTint: 'rgba(181, 98, 46, 0.11)',
  },
  dark: {
    bg: '#0A0B0D',
    overlay: 'transparent',
    border: 'rgba(255, 255, 255, 0.12)',
    rule: 'rgba(255, 255, 255, 0.10)',
    cardFill: 'rgba(255, 255, 255, 0.05)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    accentBorder: 'rgba(206, 123, 69, 0.36)',
    shadow: '#000000',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentTint: 'rgba(206, 123, 69, 0.14)',
  },
} as const;

type Pal = (typeof palette)[keyof typeof palette];

function joinNatural(items: string[]): string {
  if (items.length <= 1) return items.join('');
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export default function OnboardingScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useGate();

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [reason, setReason] = useState<JoinReason | null>(null);
  const [needs, setNeeds] = useState<CurrentNeed[]>([]);
  const [experience, setExperience] = useState<ExperienceLevel | null>(null);
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entry = useSharedValue(1);
  const reveal = useSharedValue(0);
  const pulse = useSharedValue(0.35);

  // Statement / "moment" screens are centered; the question steps are left-aligned.
  const centered = step === 0 || step === 4 || step === 5;
  const footerStep = step === 0 || step === 2 || step === 3 || (step === 4 && !building) || step === 5;
  const canContinue = useMemo(() => {
    if (step === 2) return needs.length > 0;
    if (step === 3) return name.trim().length >= 2 && !!experience;
    return true;
  }, [experience, name, needs.length, step]);

  useEffect(() => {
    // The native iOS tab bar is a persistent overlay; hide it while onboarding
    // (e.g. when restarting setup from Account). No-op on first run.
    if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, []);

  // Per-step entry animation.
  useEffect(() => {
    entry.value = 0;
    entry.value = withTiming(1, EASE);
  }, [entry, step]);

  // Step 4 — "build" the journey, then reveal the personalized overview.
  useEffect(() => {
    if (step !== 4) return;
    setBuilding(true);
    reveal.value = 0;
    pulse.value = withRepeat(withTiming(1, { duration: 720, easing: Easing.inOut(Easing.quad) }), -1, true);
    const t = setTimeout(() => {
      setBuilding(false);
      reveal.value = withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, BUILD_MS);
    return () => clearTimeout(t);
  }, [step, reveal, pulse]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: entry.value,
    transform: [{ translateY: (1 - entry.value) * 14 }],
  }));
  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * 12 }],
  }));
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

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

  // Single-select that drifts forward, so it feels like Selah is listening.
  function pickReason(value: JoinReason) {
    Haptics.selectionAsync();
    setReason(value);
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(advance, 320);
  }

  function pickExperience(value: ExperienceLevel) {
    Haptics.selectionAsync();
    setExperience(value);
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
    if (!reason || !experience || needs.length === 0) return;
    setSaving(true);
    try {
      await saveOnboardingProfile({ name, reason, experience, needs });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Hand off to the gate — it routes to sign-in (to save the path).
      completeOnboarding();
    } finally {
      setSaving(false);
    }
  }

  const overview = useMemo(() => {
    if (!reason || !experience) return null;
    const needText = joinNatural(needs.map(n => NEED_LABELS[n].toLowerCase()));
    return {
      title: `${name.trim()}, here's your path.`,
      body: `You came to Selah to ${REASON_CLAUSE[reason]}. ${PACE_CLAUSE[experience]} When ${needText} weigh on you, Selah keeps the right words close — chosen for exactly that.`,
      focus: [
        { label: 'DRAWN TO', value: REASON_LABELS[reason] },
        { label: 'STARTING FROM', value: EXPERIENCE_LABELS[experience] },
        { label: 'TENDING TO', value: needs.map(n => NEED_LABELS[n]).join('  ·  ') },
      ],
    };
  }, [experience, name, needs, reason]);

  // Eyebrow only appears on the "moment" screens (4 & 5); the question steps
  // lead with the question itself so nothing reads as a restatement.
  const eyebrow = step === 4 ? (building ? 'CREATING YOUR PATH' : 'YOUR BIBLE JOURNEY') : 'ALMOST THERE';

  const progress = (step + 1) / TOTAL_STEPS;
  const ctaLabel = step === 0 ? 'Begin' : step === 5 ? (saving ? 'Saving…' : 'Save my path') : 'Continue';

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
        {step > 0 ? (
          <View style={[styles.progressTrack, { backgroundColor: p.rule }]}>
            <View style={[styles.progressFill, { backgroundColor: p.accent, width: `${progress * 100}%` }]} />
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <View style={styles.backButton} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          centered && styles.contentCentered,
          { paddingBottom: insets.bottom + 40 },
        ]}
      >
        <Animated.View style={animatedStyle}>
          {(step === 4 || step === 5) && (
            <View style={[styles.datelineRow, centered && styles.datelineRowCentered]}>
              <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
              <Text style={[styles.dateline, { color: p.ink4 }]}>{eyebrow}</Text>
            </View>
          )}

          {/* 0 — Welcome */}
          {step === 0 && (
            <View style={styles.center}>
              <View style={styles.masthead}>
                <View style={[styles.mastheadRule, { backgroundColor: p.accent }]} />
                <Text style={[styles.mastheadWord, { color: p.ink3 }]}>SELAH</Text>
                <View style={[styles.mastheadRule, { backgroundColor: p.accent }]} />
              </View>
              <Text style={[styles.welcomeTitle, { color: p.ink }]}>
                Meet <Text style={styles.welcomeTitleEm}>Scripture</Text>{'\n'}where you are.
              </Text>
              <Text style={[styles.subheading, { color: p.ink2 }]}>
                Selah helps you understand the Bible, ask honest questions, and find guidance for what
                you’re walking through.
              </Text>
            </View>
          )}

          {/* 1 — Emotional reason */}
          {step === 1 && (
            <View>
              <Text style={[styles.prompt, { color: p.ink }]}>What brought you here?</Text>
              <Text style={[styles.helper, { color: p.ink4 }]}>There’s no wrong answer.</Text>
              <ChoiceList
                p={p}
                scheme={scheme}
                choices={REASON_CHOICES}
                isSelected={v => reason === v}
                onSelect={pickReason}
              />
            </View>
          )}

          {/* 2 — Desired help */}
          {step === 2 && (
            <View>
              <Text style={[styles.prompt, { color: p.ink }]}>What do you most need right now?</Text>
              <Text style={[styles.helper, { color: p.ink4 }]}>Choose up to three.  {needs.length}/3</Text>
              <ChoiceList
                p={p}
                scheme={scheme}
                choices={NEED_CHOICES}
                isSelected={v => needs.includes(v)}
                onSelect={toggleNeed}
              />
            </View>
          )}

          {/* 3 — Name + faith stage */}
          {step === 3 && (
            <View>
              <Text style={[styles.prompt, { color: p.ink }]}>What should I call you?</Text>
              <View style={styles.nameWrap}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="your name"
                  placeholderTextColor={p.ink4}
                  selectionColor={p.accent}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  style={[styles.nameInput, { color: p.ink }]}
                />
                <View style={[styles.nameRule, { backgroundColor: name.trim() ? p.accent : p.rule }]} />
              </View>

              <Text style={[styles.subPrompt, { color: p.ink }]}>And where are you in your faith?</Text>
              <ChoiceList
                p={p}
                scheme={scheme}
                choices={EXPERIENCE_CHOICES}
                isSelected={v => experience === v}
                onSelect={pickExperience}
              />
            </View>
          )}

          {/* 4 — Personalization moment */}
          {step === 4 && building && (
            <View style={styles.center}>
              <Text style={[styles.buildingText, { color: p.ink2 }]}>Shaping your path…</Text>
              <Animated.View style={[styles.buildingRule, { backgroundColor: p.accent }, pulseStyle]} />
            </View>
          )}
          {step === 4 && !building && overview && (
            <Animated.View style={[styles.center, revealStyle]}>
              <Text style={[styles.journeyTitle, { color: p.ink }]}>{overview.title}</Text>
              <Text style={[styles.journeyBody, styles.centerText, { color: p.ink2 }]}>{overview.body}</Text>
              <View style={[styles.focusRule, { backgroundColor: p.rule }]} />
              <View style={styles.focusList}>
                {overview.focus.map(item => (
                  <View key={item.label} style={styles.focusItem}>
                    <Text style={[styles.focusLabel, { color: p.ink4 }]}>{item.label}</Text>
                    <Text style={[styles.focusValue, { color: p.ink }]}>{item.value}</Text>
                  </View>
                ))}
              </View>
            </Animated.View>
          )}

          {/* 5 — Path ready */}
          {step === 5 && (
            <View style={styles.center}>
              <Text style={[styles.readyTitle, { color: p.ink }]}>Your path is ready.</Text>
              <Text style={[styles.lead, styles.centerText, { color: p.ink2 }]}>
                Sign in so your readings, highlights, and reflections are always here — on any device,
                whenever you return.
              </Text>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {footerStep && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
          <Pressable
            disabled={!canContinue || saving}
            onPress={goNext}
            hitSlop={14}
            style={({ pressed }) => [
              styles.cta,
              { opacity: !canContinue || saving ? 0.32 : pressed ? 0.55 : 1 },
            ]}
          >
            <View style={styles.ctaRow}>
              <Text style={[styles.ctaText, { color: p.accent }]}>{ctaLabel}</Text>
              <Text style={[styles.ctaArrow, { color: p.accent }]}>→</Text>
            </View>
            <View style={[styles.ctaRule, { backgroundColor: p.accent }]} />
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

function ChoiceList<T extends string>({
  p,
  scheme,
  choices,
  isSelected,
  onSelect,
}: {
  p: Pal;
  scheme: Scheme;
  choices: Choice<T>[];
  isSelected: (value: T) => boolean;
  onSelect: (value: T) => void;
}) {
  const intensity = scheme === 'dark' ? 26 : 42;
  const tint = scheme === 'dark' ? 'dark' : 'light';
  return (
    <View style={styles.optionList}>
      {choices.map(choice => {
        const selected = isSelected(choice.value);
        return (
          <Pressable
            key={choice.value}
            onPress={() => onSelect(choice.value)}
            style={({ pressed }) => ({ opacity: pressed ? 0.82 : 1 })}
          >
            <BlurView
              intensity={intensity}
              tint={tint}
              style={[
                styles.optionCard,
                { borderColor: selected ? p.accentBorder : p.cardBorder, shadowColor: p.shadow },
              ]}
            >
              <View
                style={[StyleSheet.absoluteFillObject, { backgroundColor: selected ? p.accentTint : p.cardFill }]}
              />
              <Text style={[styles.optionText, { color: selected ? p.accent : p.ink }]}>{choice.inline}</Text>
              <View
                style={[
                  styles.optionDot,
                  {
                    borderColor: selected ? p.accent : p.border,
                    backgroundColor: selected ? p.accent : 'transparent',
                  },
                ]}
              />
            </BlurView>
          </Pressable>
        );
      })}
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
  contentCentered: {
    justifyContent: 'center',
    paddingTop: 0,
  },
  center: {
    alignItems: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  datelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 22,
  },
  datelineRowCentered: {
    justifyContent: 'center',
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

  // Welcome
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 40,
  },
  mastheadRule: {
    width: 22,
    height: 1,
  },
  mastheadWord: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 12,
    letterSpacing: 4.5,
  },
  welcomeTitle: {
    fontFamily: 'Newsreader_300Light',
    textAlign: 'center',
    fontSize: 45,
    lineHeight: 53,
    letterSpacing: -0.9,
    includeFontPadding: false,
  },
  welcomeTitleEm: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  subheading: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17.5,
    lineHeight: 29,
    letterSpacing: 0.1,
    textAlign: 'center',
    marginTop: 26,
    maxWidth: 332,
  },
  lead: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 28,
    marginTop: 24,
  },

  // Question steps
  prompt: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 34,
    lineHeight: 44,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  subPrompt: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.3,
    marginTop: 44,
    includeFontPadding: false,
  },
  helper: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 14,
  },
  nameWrap: {
    marginTop: 28,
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

  // Frosted-glass option surfaces
  optionList: {
    marginTop: 24,
    marginHorizontal: -16,
    gap: 10,
  },
  optionCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 2,
  },
  optionText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: 0.1,
    flex: 1,
  },
  optionDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 1.5,
  },

  // Personalization moment
  buildingText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 27,
    letterSpacing: -0.2,
  },
  buildingRule: {
    width: 48,
    height: 1.5,
    borderRadius: 1,
    marginTop: 24,
  },
  journeyTitle: {
    fontFamily: 'Newsreader_300Light',
    textAlign: 'center',
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  journeyBody: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 28,
    marginTop: 20,
  },
  focusRule: {
    width: 40,
    height: 1.5,
    borderRadius: 1,
    marginTop: 32,
  },
  focusList: {
    marginTop: 8,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  focusItem: {
    alignItems: 'center',
    marginTop: 22,
  },
  focusLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.2,
  },
  focusValue: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19,
    lineHeight: 26,
    textAlign: 'center',
    marginTop: 7,
    paddingHorizontal: 12,
  },

  // Path ready
  readyTitle: {
    fontFamily: 'Newsreader_300Light',
    textAlign: 'center',
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -0.8,
    includeFontPadding: false,
  },

  // Footer CTA (quiet text link)
  footer: {
    paddingHorizontal: 28,
    paddingTop: 12,
    alignItems: 'center',
  },
  cta: {
    alignItems: 'center',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  ctaText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 22,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  ctaArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 20,
    lineHeight: 22,
    includeFontPadding: false,
  },
  ctaRule: {
    width: 54,
    height: 1.5,
    borderRadius: 1,
    marginTop: 11,
  },
});
