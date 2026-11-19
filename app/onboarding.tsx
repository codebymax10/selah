import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ReduceMotion,
  runOnUI,
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  runOnJS,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import WrapText from '@/components/WrapText';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/constants/legalUrls';
import { usePinScrollToEnd, useScreenKeyboardLift } from '@/lib/keyboardPad';
import {
  clearOnboardingDraft,
  completeStagedOnboarding,
  readOnboardingDraft,
  readOnboardingProfile,
  stageOnboardingProfile,
  writeOnboardingDraft,
  type CurrentNeed,
  type ExperienceLevel,
  type JoinReason,
} from '@/lib/useOnboardingProfile';
import { draftResumeStep } from '@/lib/onboardingDraft';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { recommendFirstReading } from '@/lib/firstReadingRecommendation';
import { revealParagraphs } from '@/lib/onboardingReveal';
import { readFirstReading, writeFirstReading } from '@/lib/firstReading';
import { NativeTabBar } from '@/modules/liquid-glass';
import { setPersonProperties, track } from '@/lib/analytics';
import { logConversion } from '@/lib/firebaseConversions';

const BACKGROUND_TEXTURE = require('../assets/images/home-parchment-bg.png');
// Buttons follow the reader's text size up to this cap; the box grows with
// the label (minHeight, not height) so nothing clips.
const BUTTON_FONT_SCALE_MAX = 2;
const IS_ANDROID = Platform.OS === 'android';
const STEP_EASING = Easing.out(Easing.cubic);
const STEP_ENTERING = FadeIn.duration(200)
  .easing(STEP_EASING)
  .reduceMotion(ReduceMotion.System);
const WELCOME_ENTERING = FadeInDown.delay(60)
  .duration(520)
  .easing(STEP_EASING)
  .reduceMotion(ReduceMotion.System);
const WELCOME_CTA_ENTERING = FadeIn.delay(180)
  .duration(400)
  .easing(STEP_EASING)
  .reduceMotion(ReduceMotion.System);
const PROGRESS_ENTERING = FadeIn.duration(240)
  .easing(STEP_EASING)
  .reduceMotion(ReduceMotion.System);
// The reveal arrives in order — title, what you told us, what Selah will do,
// your first reading — then the button, so it reads as one thought.
// One sequence, a beat apart, each fading in with a small upward drift.
const REVEAL_BEAT = 320;
const REVEAL_MS = 700;
const revealEntering = (delay: number) => () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 10 }] },
    animations: {
      opacity: withDelay(delay, withTiming(1, { duration: REVEAL_MS, easing: STEP_EASING })),
      transform: [{ translateY: withDelay(delay, withTiming(0, { duration: REVEAL_MS, easing: STEP_EASING })) }],
    },
  };
};
const TOTAL_STEPS = 7;
const BUILD_MS = 1500;

type Choice<T extends string> = { value: T; inline: string; detail?: string };

const REASON_CHOICES: Choice<JoinReason>[] = [
  { value: 'understand', inline: 'Understand the Bible' },
  { value: 'closer', inline: 'Grow closer to God' },
  { value: 'habit', inline: 'Build a daily habit' },
  { value: 'guidance', inline: 'Find guidance' },
  { value: 'deeper', inline: 'Go deeper in faith' },
];

const NEED_CHOICES: Choice<CurrentNeed>[] = [
  { value: 'explanations', inline: 'Simple Bible explanations' },
  { value: 'verses', inline: 'Verses for my situation' },
  { value: 'reading_path', inline: 'A daily reading path' },
  { value: 'consistency', inline: 'Help staying consistent' },
  { value: 'answers', inline: 'Answers to faith questions' },
];

const EXPERIENCE_CHOICES: Choice<ExperienceLevel>[] = [
  {
    value: 'new',
    inline: "I'm just starting",
    detail: 'New to the Bible and want simple guidance.',
  },
  {
    value: 'some',
    inline: "I've read a little before",
    detail: 'Know some stories, but still get confused.',
  },
  {
    value: 'regularly',
    inline: 'I know the basics',
    detail: 'Understand parts of the Bible, but want clearer meaning and context.',
  },
];

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.32)',
    border: 'rgba(74, 52, 32, 0.20)',
    rule: 'rgba(120, 92, 60, 0.13)',
    cardFill: 'rgba(255, 251, 244, 0.50)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.30)',
    shadow: '#3A2716',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    onAccent: '#FBF6EE',
    ctaSolid: '#B5622E',
    onCtaSolid: '#FBF6EE',
    ctaFill: 'rgba(181, 98, 46, 0.15)',
  },
  dark: {
    bg: '#151312',
    overlay: 'transparent',
    border: 'rgba(255, 255, 255, 0.22)',
    rule: 'rgba(255, 255, 255, 0.15)',
    cardFill: 'rgba(255, 255, 255, 0.09)',
    cardBorder: 'rgba(255, 255, 255, 0.17)',
    accentTint: 'rgba(255, 255, 255, 0.06)',
    accentBorder: 'rgba(216, 155, 102, 0.38)',
    shadow: '#000000',
    ink: '#F6F4F0',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    accent: '#E0A672',
    onAccent: '#211307',
    ctaSolid: '#EFE4D2',
    onCtaSolid: '#2A1B10',
    ctaFill: 'rgba(255, 255, 255, 0.07)',
  },
} as const;

type Pal = (typeof palette)[keyof typeof palette];

export default function OnboardingScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const {
    user,
    signInWithApple,
    signInWithGoogle,
    createAccount,
    mergeGuestIntoExistingAccount,
    beginAuthHandoff,
    completeAuthHandoff,
  } = useAuth();
  const { completeOnboarding, continueAsGuest, onboarded } = useGate();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  const [step, setStep] = useState(0);
  const [readingChoice, setReadingChoice] = useState<'read' | 'explore'>('read');
  const [returningSignIn, setReturningSignIn] = useState(false);
  const hardwareBackRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => hardwareBackRef.current());
    return () => sub.remove();
  }, []);
  const [name, setName] = useState('');
  const [reason, setReason] = useState<JoinReason | null>(null);
  const [needs, setNeeds] = useState<CurrentNeed[]>([]);
  const [experience, setExperience] = useState<ExperienceLevel | null>(null);
  const [customReason, setCustomReason] = useState('');
  const [customNeed, setCustomNeed] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingAuth, setPendingAuth] = useState<null | 'apple' | 'google' | 'guest'>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [shapedPathKey, setShapedPathKey] = useState<string | null>(null);

  // Resume after a force-close. A staged profile (they reached the sign-in
  // step) wins; otherwise the answers-in-progress draft puts them back on the
  // step they were on. Draft writes wait until this has settled so an empty
  // first render can't overwrite what's on disk.
  const draftHydrated = useRef(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([readFirstReading(), readOnboardingProfile(), readOnboardingDraft()])
      .then(([reading, profile, draft]) => {
        if (cancelled) return;
        if (reading?.phase === 'pending' && profile) {
          setName(profile.name);
          setReason(profile.reason);
          setNeeds(profile.needs);
          setExperience(profile.experience);
          setCustomReason(profile.customReason ?? '');
          setCustomNeed(profile.customNeed ?? '');
          setReadingChoice(reading.choice);
          setStep(6);
          return;
        }
        const resumeStep = draftResumeStep(draft);
        if (draft && resumeStep !== null) {
          setName(draft.name);
          setReason(draft.reason);
          setNeeds(draft.needs);
          setExperience(draft.experience);
          setCustomReason(draft.customReason);
          setCustomNeed(draft.customNeed);
          setReadingChoice(draft.readingChoice);
          setStep(resumeStep);
          track('onboarding_resumed', { step_index: resumeStep });
        }
      })
      .catch(() => {})
      .finally(() => { draftHydrated.current = true; });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!draftHydrated.current || returningSignIn || step > 5) return;
    void writeOnboardingDraft({
      version: 1, step, name, reason, needs, experience, customReason, customNeed, readingChoice,
      updatedAt: Date.now(),
    });
  }, [step, name, reason, needs, experience, customReason, customNeed, readingChoice, returningSignIn]);

  const progressValue = useSharedValue(1 / TOTAL_STEPS);

  // Steps: 0 welcome · 1 reason · 2 needs · 3 name · 4 familiarity · 5 personalize · 6 ready
  useEffect(() => {
    // This screen can re-render (or briefly remount at step 0) while the gate
    // routes to the tabs. A step view fired then lands AFTER onboarding_completed
    // and reads as the reader restarting — it did for 5 of 28 completions.
    if (onboarded) return;
    const STEP_NAMES = ['welcome', 'reason', 'needs', 'name', 'familiarity', 'personalize', 'ready'];
    track('onboarding_step_viewed', { step: STEP_NAMES[step] ?? String(step), step_index: step });
  }, [step, onboarded]);

  // Android keyboard lift (see lib/keyboardPad): the scroll area gets the
  // slack-capped lift, anchored on the step view's layout — the content
  // container flexGrows and the name step centers, so onContentSizeChange
  // wouldn't reveal where the real content ends. The footer always needs the
  // full keyboard height to stay above it.
  const {
    liftStyle: scrollLift,
    keyboardHeight,
    onViewportLayout,
    onAnchorLayout,
  } = useScreenKeyboardLift(28); // gap: the footer lifts with the keyboard, so "just above the keyboard" is the footer's top edge — keep content clear of it
  const footerLift = useAnimatedStyle(() => ({
    transform: [{ translateY: IS_ANDROID ? -keyboardHeight.value : 0 }],
  }));
  // iOS: the KeyboardAvoidingView already lifts the footer above the keyboard,
  // so the home-indicator inset it normally clears becomes dead space between
  // the button and the keys — fold it away as the keyboard rises.
  // Welcome carries the sign-in line beneath its button, so it sits lower to
  // keep the button itself from floating too high above the home indicator.
  const footerBase = step === 0 ? 10 : 24;
  const footerPad = useAnimatedStyle(() => ({
    paddingBottom:
      insets.bottom + footerBase - (IS_ANDROID ? 0 : Math.min(keyboardHeight.value, insets.bottom)),
  }), [footerBase, insets.bottom]);
  usePinScrollToEnd(keyboardHeight, scrollRef);
  // iOS scrolls only far enough to reveal the focused input, leaving the rule
  // beneath it under the keyboard; the custom fields are the last thing in the
  // content, so once the keyboard has landed, show the end.
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (IS_ANDROID) return;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (stepRef.current !== 1 && stepRef.current !== 2) return;
      runOnUI(() => {
        scrollTo(scrollRef, 0, 100000, true);
      })();
    });
    return () => sub.remove();
  }, [scrollRef]);
  const resetScroll = () => {
    runOnUI(() => {
      scrollTo(scrollRef, 0, 0, false);
    })();
  };

  const centered = step === 0 || step === 3 || step === 5 || step === 6;
  const canContinue = useMemo(() => {
    if (step === 1) return reason === 'other' ? customReason.trim().length > 0 : reason !== null;
    if (step === 2) {
      if (needs.length === 0) return false;
      if (needs.includes('other')) return customNeed.trim().length > 0;
      return true;
    }
    if (step === 3) return name.trim().length >= 2;
    if (step === 4) return !!experience;
    return true;
  }, [customNeed, customReason, experience, name, needs, reason, step]);

  const authDisabled = saving || pendingAuth !== null;
  const currentPathKey = useMemo(() => {
    if (!reason || !experience || needs.length === 0 || name.trim().length < 2) return null;
    return JSON.stringify({
      name: name.trim(),
      reason,
      customReason: reason === 'other' ? customReason.trim() : '',
      needs,
      customNeed: needs.includes('other') ? customNeed.trim() : '',
      experience,
    });
  }, [customNeed, customReason, experience, name, needs, reason]);
  // Derive this during render so the shaping screen is present on the very
  // first frame of step 5. A state update from an effect happens after that
  // frame and briefly exposed the finished overview before shaping began.
  const building =
    step === 5 && currentPathKey !== null && shapedPathKey !== currentPathKey;
  const footerStep =
    step === 0 ||
    step === 1 ||
    step === 2 ||
    step === 3 ||
    step === 4 ||
    (step === 5 && !building);

  useEffect(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
  }, []);

  useEffect(() => {
    progressValue.value = withTiming((step + 1) / TOTAL_STEPS, {
      duration: 340,
      easing: STEP_EASING,
    });
  }, [progressValue, step]);

  // Step 5 — "build" the journey, then reveal the personalized overview.
  useEffect(() => {
    if (step !== 5) return;
    if (!currentPathKey) return;
    if (shapedPathKey === currentPathKey) return;

    const t = setTimeout(() => {
      setShapedPathKey(currentPathKey);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, BUILD_MS);
    return () => clearTimeout(t);
  }, [currentPathKey, shapedPathKey, step]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressValue.value * 100}%`,
  }));

  function advance() {
    resetScroll();
    setStep(s => Math.min(s + 1, TOTAL_STEPS - 1));
  }

  function goNext() {
    if (!canContinue || saving) return;
    Keyboard.dismiss();
    Haptics.selectionAsync();
    // The boot-time anonymous session means this person is already identified,
    // so the name attaches even if they abandon onboarding after this step.
    if (step === 3) setPersonProperties({ name: name.trim() });
    if (step < TOTAL_STEPS - 1) advance();
  }

  // Android hardware back steps back through onboarding like the on-screen
  // arrow; only the first step (nothing to go back to) lets the OS exit.
  hardwareBackRef.current = () => {
    if (step === 0 && !returningSignIn) return false;
    goBack();
    return true;
  };

  function goBack() {
    if (returningSignIn) { setReturningSignIn(false); setStep(0); return; }
    if (step === 0 || saving) return;
    Keyboard.dismiss();
    resetScroll();
    Haptics.selectionAsync();
    setStep(s => s - 1);
  }

  function pickReason(value: JoinReason) {
    Haptics.selectionAsync();
    setReason(value);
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

  async function stagePath() {
    if (returningSignIn) return;
    if (!reason || !experience || needs.length === 0) {
      throw new Error('Your path is missing a few details. Please go back and finish setup.');
    }
    const recommendation = recommendFirstReading({ reason, experience, needs });
    const previous = await readFirstReading();
    await writeFirstReading({
      version: 1, starterKey: recommendation.starter.key, choice: readingChoice,
      phase: 'pending', createdAt: previous?.phase === 'pending' ? previous.createdAt : Date.now(),
    });
    await stageOnboardingProfile({
      name,
      reason,
      experience,
      needs,
      customReason: reason === 'other' ? customReason : undefined,
      customNeed: needs.includes('other') ? customNeed : undefined,
    });
  }

  async function handleProvider(provider: 'apple' | 'google') {
    if (authDisabled) return;
    let continueHandoff = false;
    setAuthError(null);
    setSaving(true);
    setPendingAuth(provider);
    try {
      // Persist personalization before OAuth changes the local-data namespace.
      // The staged marker keeps the gate on this final step if auth is cancelled.
      await stagePath();
      if (user?.is_anonymous) {
        // A guest session already exists (they chose guest earlier, or a mint
        // survived an abandoned attempt). It must be UPGRADED in place via
        // linkIdentity — a fresh sign-in would orphan whatever it holds. The
        // cost is a second provider round trip when the identity turns out to
        // belong to an existing account, which is why onboarding no longer
        // starts here: nothing mints a guest before this screen.
        const result = await createAccount(provider);
        if (result.status === 'cancelled') return;
        if (result.status === 'existing-account') {
          // Reinstall by a returning user: merge the (nearly empty) guest into
          // their real account so this session's identity chain still resolves.
          const merged = await mergeGuestIntoExistingAccount(provider);
          if (!merged) return;
        }
      } else {
        // The normal path: no session yet, so sign in directly — ONE provider
        // round trip for new and returning readers alike, and Apple gets its
        // native sheet instead of a web login.
        const signedIn = provider === 'apple' ? await signInWithApple() : await signInWithGoogle();
        if (!signedIn) return;
      }
      // Android's successful callback is already covered natively. Keep the
      // matching React veil above profile handoff and routing until Home is
      // ready; opening or cancelling the provider never covers this page.
      beginAuthHandoff();
      if (returningSignIn && !(await readOnboardingProfile())) {
        setReturningSignIn(false);
        setStep(1);
        return;
      }
      await completeStagedOnboarding();
      await clearOnboardingDraft();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (!returningSignIn) {
        track('onboarding_completed', { auth_method: provider, join_reason: reason ?? 'unknown', experience: experience ?? 'unknown', flow_version: 'first_reading_v1' });
        setPersonProperties({ name: name.trim(), join_reason: reason ?? 'unknown', experience: experience ?? 'unknown', auth_provider: provider });
        logConversion('onboarding_completed');
      }
      completeOnboarding();
      continueHandoff = true;
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      if (!continueHandoff) completeAuthHandoff();
      setSaving(false);
      setPendingAuth(null);
    }
  }

  async function handleGuest() {
    if (authDisabled) return;
    let continueHandoff = false;
    setAuthError(null);
    setSaving(true);
    setPendingAuth('guest');
    try {
      // Anonymous auth changes namespaces too, so use the same staged handoff.
      await stagePath();
      beginAuthHandoff();
      await continueAsGuest();
      if (returningSignIn && !(await readOnboardingProfile())) {
        setReturningSignIn(false);
        setStep(1);
        return;
      }
      await completeStagedOnboarding();
      await clearOnboardingDraft();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (!returningSignIn) {
        track('onboarding_completed', { auth_method: 'guest', join_reason: reason ?? 'unknown', experience: experience ?? 'unknown', flow_version: 'first_reading_v1' });
        setPersonProperties({ name: name.trim(), join_reason: reason ?? 'unknown', experience: experience ?? 'unknown' });
        logConversion('onboarding_completed');
      }
      track('guest_session_started', { screen: 'onboarding' });
      completeOnboarding();
      continueHandoff = true;
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      if (!continueHandoff) completeAuthHandoff();
      setSaving(false);
      setPendingAuth(null);
    }
  }

  const recommendation = useMemo(() => reason && experience && needs.length
    ? recommendFirstReading({ reason, experience, needs }) : null, [reason, experience, needs]);

  // What they told us, said back, then what Selah does about it (see
  // lib/onboardingReveal.ts). Their own answers are set a weight heavier.
  const revealCopy = useMemo(() => reason && experience
    ? revealParagraphs({ reason, customReason, experience, needs, customNeed }) : [],
  [reason, customReason, experience, needs, customNeed]);

  // Tapping "Start my journey" lets the reveal settle away (a soft fade and a
  // small lift) before the next step fades in, so it reads as one motion.
  const leaving = useSharedValue(0);
  useEffect(() => { leaving.value = 0; }, [step, leaving]);
  function startJourney() {
    if (!canContinue || saving || leaving.value > 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    leaving.value = withTiming(1, { duration: 320, easing: STEP_EASING }, finished => {
      if (finished) runOnJS(chooseReading)('read');
    });
  }
  const leavingStyle = useAnimatedStyle(() => ({
    opacity: 1 - leaving.value,
    transform: [{ translateY: -10 * leaving.value }],
  }));

  function chooseReading(choice: 'read' | 'explore') {
    if (!recommendation || saving) return;
    setReadingChoice(choice);
    goNext();
  }

  const ctaLabel = step === 0 ? 'Begin' : step === 5 ? 'Start my journey' : 'Continue';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: p.bg }]}
    >
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#171513', '#151312', '#121110']}
          locations={[0, 0.46, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.overlay }]} />
        </>
      )}

      <View style={styles.keyboardFrame}>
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
          <Animated.View
            entering={PROGRESS_ENTERING}
            style={[styles.progressTrack, { backgroundColor: p.rule }]}
          >
            <Animated.View
              style={[styles.progressFill, { backgroundColor: p.accent }, progressStyle]}
            />
          </Animated.View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <View style={styles.backButton} />
      </View>

      {/* Static clip window below the top bar: the lifts inside slide up with
          the keyboard, so the top bar never moves and risen content is
          clipped instead of overlapping the progress track. */}
      <View style={styles.liftClip}>
      <Animated.View style={[styles.liftBody, scrollLift]}>
      <Animated.ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onLayout={onViewportLayout}
        contentContainerStyle={[
          styles.content,
          centered && styles.contentCentered,
          { paddingBottom: insets.bottom + 40 },
        ]}
      >
        <Animated.View
          key={step}
          entering={step === 0 ? WELCOME_ENTERING : STEP_ENTERING}
          onLayout={onAnchorLayout}
        >
          {step === 6 && (
            <View style={[styles.datelineRow, centered && styles.datelineRowCentered]}>
              <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
              <Text style={[styles.dateline, { color: p.ink4 }]}>ALMOST THERE</Text>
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
              <WrapText
                segments={[
                  { text: 'Meet ' },
                  { text: 'Scripture', style: styles.welcomeTitleEm },
                  { text: '\nwhere you are.' },
                ]}
                style={[styles.welcomeTitle, { color: p.ink }]}
              />
              <WrapText
                text="Selah helps you understand the Bible, ask honest questions, and find guidance for what you’re walking through."
                style={[styles.subheading, { color: p.ink2 }]}
              />
            </View>
          )}

          {/* 1 — Emotional reason */}
          {step === 1 && (
            <View>
              <WrapText
                segments={[
                  { text: 'What brought you ' },
                  { text: 'here', style: styles.promptEm },
                  { text: '?' },
                ]}
                style={[styles.prompt, { color: p.ink }]}
              />
              <View style={styles.optionList}>
                {REASON_CHOICES.map(c => (
                  <OptionRow
                    key={c.value}
                    label={c.inline}
                    selected={reason === c.value}
                    onPress={() => pickReason(c.value)}
                    p={p}
                  />
                ))}
                <OptionRow
                  label="Something else…"
                  muted
                  selected={reason === 'other'}
                  onPress={() => pickReason('other')}
                  p={p}
                />
              </View>
              {reason === 'other' && (
                <CustomField value={customReason} onChangeText={setCustomReason} onSubmit={goNext} p={p} />
              )}
            </View>
          )}

          {/* 2 — Desired help */}
          {step === 2 && (
            <View>
              <WrapText
                segments={[
                  { text: 'What do you ' },
                  { text: 'need', style: styles.promptEm },
                  { text: ' most?' },
                ]}
                style={[styles.prompt, { color: p.ink }]}
              />
              <Text style={[styles.helper, { color: p.ink4 }]}>Choose up to three.  {needs.length}/3</Text>
              <View style={styles.optionList}>
                {NEED_CHOICES.map(c => (
                  <OptionRow
                    key={c.value}
                    label={c.inline}
                    selected={needs.includes(c.value)}
                    onPress={() => toggleNeed(c.value)}
                    p={p}
                  />
                ))}
                <OptionRow
                  label="Something else…"
                  muted
                  selected={needs.includes('other')}
                  onPress={() => toggleNeed('other')}
                  p={p}
                />
              </View>
              {needs.includes('other') && (
                <CustomField value={customNeed} onChangeText={setCustomNeed} p={p} />
              )}
            </View>
          )}

          {/* 3 — Name (centered moment) */}
          {step === 3 && (
            <View style={styles.center}>
              <WrapText
                segments={[
                  { text: 'What should I call ' },
                  { text: 'you', style: styles.promptEm },
                  { text: '?' },
                ]}
                style={[styles.prompt, styles.centerText, { color: p.ink }]}
              />
              <View style={styles.nameFieldWrap}>
                {/* Android draws the cursor at the trailing edge of a centered
                    native placeholder, so the hint is our own Text there and
                    the input stays hint-less (cursor sits dead center). */}
                {IS_ANDROID && name === '' && (
                  <Text
                    numberOfLines={1}
                    style={[styles.nameInputCentered, styles.namePlaceholder, { color: p.ink4 }]}
                  >
                    your name
                  </Text>
                )}
                <TextInput
                  value={name}
                  onChangeText={setName}
                  maxLength={50}
                  placeholder={IS_ANDROID ? undefined : 'your name'}
                  placeholderTextColor={p.ink4}
                  selectionColor={p.accent}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={goNext}
                  textAlign="center"
                  style={[styles.nameInputCentered, { color: p.ink }]}
                />
                <View style={[styles.nameRuleCentered, { backgroundColor: name.trim() ? p.accent : p.rule }]} />
              </View>
            </View>
          )}

          {/* 4 — Bible familiarity */}
          {step === 4 && (
            <View>
              <WrapText
                segments={[
                  { text: 'How familiar are you\nwith the ' },
                  { text: 'Bible', style: styles.promptEm },
                  { text: '?' },
                ]}
                style={[styles.prompt, { color: p.ink }]}
              />
              <View style={styles.optionList}>
                {EXPERIENCE_CHOICES.map(c => (
                  <OptionRow
                    key={c.value}
                    label={c.inline}
                    detail={c.detail}
                    selected={experience === c.value}
                    onPress={() => pickExperience(c.value)}
                    p={p}
                  />
                ))}
              </View>
            </View>
          )}

          {/* 5 — Personalization moment */}
          {step === 5 && building && (
            <View style={styles.center}>
              <WrapText text="Finding your first reading…" style={[styles.buildingText, { color: p.ink2 }]} />
            </View>
          )}
          {step === 5 && !building && recommendation && (
            <Animated.View style={[styles.reveal, leavingStyle]}>
              <Animated.View entering={revealEntering(0)} style={styles.revealBlock}>
                <WrapText
                  text={`Based on what you shared, ${name.trim()}.`}
                  style={[styles.readyTitle, styles.revealTitle, { color: p.ink }]}
                />
              </Animated.View>
              {revealCopy.map((paragraph, i) => (
                <Animated.View key={i} entering={revealEntering((i + 1) * REVEAL_BEAT)} style={styles.revealBlock}>
                  <WrapText
                    segments={paragraph.map(seg => (seg.em ? { text: seg.text, style: [styles.revealEm, { color: p.ink }] } : { text: seg.text }))}
                    style={[styles.lead, styles.centerText, i === 0 ? styles.revealBody : styles.revealBodyNext, { color: p.ink2 }]}
                  />
                </Animated.View>
              ))}
              <Animated.View entering={revealEntering((revealCopy.length + 1) * REVEAL_BEAT)} style={styles.revealBlock}>
                <WrapText text="Your first reading" style={[styles.lead, styles.centerText, styles.revealEyebrow, { color: p.ink3 }]} />
                <WrapText text={recommendation.starter.title} style={[styles.lead, styles.centerText, styles.revealReading, { color: p.ink }]} />
              </Animated.View>
            </Animated.View>
          )}

          {/* 6 — Path ready */}
          {step === 6 && (
            <View style={styles.center}>
              <WrapText text={returningSignIn ? "Welcome back." : readingChoice === 'read' ? "Your reading is ready." : "Welcome to Selah."} style={[styles.readyTitle, { color: p.ink }]} />
              <WrapText
                text="Sign in to save your progress across devices, or continue as a guest."
                style={[styles.lead, styles.centerText, { color: p.ink2 }]}
              />
              <View style={styles.authActions}>
                {/* Native Apple sign-in is iOS-only — hide the button elsewhere. */}
                {Platform.OS === 'ios' && (
                  <OnboardingAuthButton
                    label="Continue with Apple"
                    icon="logo-apple"
                    loading={pendingAuth === 'apple'}
                    disabled={authDisabled}
                    onPress={() => handleProvider('apple')}
                    p={p}
                    featured
                  />
                )}
                <OnboardingAuthButton
                  label="Continue with Google"
                  icon="logo-google"
                  loading={pendingAuth === 'google'}
                  disabled={authDisabled}
                  onPress={() => handleProvider('google')}
                  p={p}
                />
                {authError && <WrapText text={authError} style={[styles.authError, { color: p.accent }]} />}
                <Pressable
                  onPress={handleGuest}
                  disabled={authDisabled}
                  hitSlop={8}
                  style={({ pressed }) => [styles.guestLink, { opacity: authDisabled ? 0.4 : pressed ? 0.55 : 1 }]}
                >
                  {pendingAuth === 'guest' ? (
                    <SelahSpinner size={20} color={p.ink4} />
                  ) : (
                    <WrapText text="Continue as guest" style={[styles.guestText, { color: p.ink4 }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </Animated.View>
      </Animated.ScrollView>
      </Animated.View>

      <Animated.View style={footerLift}>
      {footerStep && (
        <Animated.View style={[styles.footer, footerPad]}>
          {step === 0 ? (
            <Animated.View entering={WELCOME_CTA_ENTERING}>
              <Pressable
                onPress={goNext}
                style={({ pressed }) => [
                  styles.ctaButton,
                  { backgroundColor: p.ctaFill, borderColor: p.accentBorder, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <WrapText text={ctaLabel} style={[styles.ctaButtonText, { color: p.accent }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
                <Ionicons name="arrow-forward" size={16} color={p.accent} />
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setReturningSignIn(true); setReadingChoice('explore'); setStep(6); }} style={({ pressed }) => [styles.welcomeSignIn, { opacity: pressed ? 0.55 : 1 }]}>
                <WrapText text="Already have an account? Sign in" style={[styles.welcomeSignInText, { color: p.ink4 }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
              </Pressable>
            </Animated.View>
          ) : step === 5 ? (
            // Entering and leaving on separate views so their transforms never fight.
            <Animated.View entering={revealEntering((revealCopy.length + 2) * REVEAL_BEAT + 120)}>
              <Animated.View style={leavingStyle}>
              <Pressable
                disabled={!canContinue || saving}
                onPress={startJourney}
                hitSlop={14}
                style={({ pressed }) => [
                  styles.ctaFilled,
                  {
                    backgroundColor: p.ctaSolid,
                    shadowColor: p.ctaSolid,
                    opacity: !canContinue || saving ? 0.4 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  },
                ]}
              >
                <WrapText text={ctaLabel} style={[styles.ctaFilledText, { color: p.onCtaSolid }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
                <Text style={[styles.ctaFilledArrow, { color: p.onCtaSolid }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX}>→</Text>
              </Pressable>
              </Animated.View>
            </Animated.View>
          ) : (
            <Pressable
              disabled={!canContinue || saving}
              onPress={goNext}
              hitSlop={14}
              style={({ pressed }) => [
                styles.ctaButton,
                {
                  backgroundColor: p.ctaFill,
                  borderColor: p.accentBorder,
                  opacity: !canContinue || saving ? 0.32 : pressed ? 0.6 : 1,
                },
              ]}
            >
              <WrapText text={ctaLabel} style={[styles.ctaButtonText, { color: p.accent }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
              <Ionicons name="arrow-forward" size={16} color={p.accent} />
            </Pressable>
          )}
        </Animated.View>
      )}

      {/* Login step has no CTA footer — pin the sign-in-wrap notice to the bottom. */}
      {step === 6 && (
        <View style={[styles.legalFooter, { paddingBottom: insets.bottom + 20 }]}>
          <WrapText
            segments={[
              { text: 'By continuing you agree to our ' },
              {
                text: 'Terms',
                style: [styles.legalLink, { color: p.ink3 }],
                onPress: () => Linking.openURL(TERMS_OF_USE_URL).catch(() => {}),
              },
              { text: ' and ' },
              {
                text: 'Privacy Policy',
                style: [styles.legalLink, { color: p.ink3 }],
                onPress: () => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {}),
              },
              { text: '.' },
            ]}
            style={[styles.legal, { color: p.ink4 }]}
          />
        </View>
      )}
      </Animated.View>
      </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function OptionRow({
  label,
  detail,
  selected,
  onPress,
  p,
  muted,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  p: Pal;
  muted?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      needsOffscreenAlphaCompositing={Platform.OS === 'android'}
      renderToHardwareTextureAndroid={Platform.OS === 'android'}
      style={({ pressed }) => [
        styles.optionCard,
        {
          backgroundColor: selected ? p.accentTint : p.cardFill,
          borderColor: selected ? p.accentBorder : p.cardBorder,
          shadowColor: p.shadow,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.optionCopy}>
        <WrapText
          text={label}
          style={[styles.optionText, { color: selected ? p.accent : muted ? p.ink3 : p.ink }]}
        />
        {detail && <WrapText text={detail} style={[styles.optionDetail, { color: p.ink3 }]} />}
      </View>
      <View
        style={[
          styles.optionDot,
          { borderColor: selected ? p.accent : p.border, backgroundColor: selected ? p.accent : 'transparent' },
        ]}
      />
    </Pressable>
  );
}

function CustomField({
  value,
  onChangeText,
  onSubmit,
  p,
}: {
  value: string;
  onChangeText: (t: string) => void;
  onSubmit?: () => void;
  p: Pal;
}) {
  return (
    <View style={styles.customWrap}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="In your own words…"
        placeholderTextColor={p.ink4}
        selectionColor={p.accent}
        autoFocus
        autoCapitalize="sentences"
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        maxLength={120}
        style={[styles.customInput, { color: p.ink }]}
      />
      <View style={[styles.customRule, { backgroundColor: value.trim() ? p.accent : p.rule }]} />
    </View>
  );
}

function OnboardingAuthButton({
  label,
  icon,
  loading,
  disabled,
  onPress,
  p,
  featured,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
  p: Pal;
  featured?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.authButton,
        featured
          ? { backgroundColor: p.accentTint, borderColor: p.accentBorder }
          : { backgroundColor: p.cardFill, borderColor: p.cardBorder },
        { opacity: disabled && !loading ? 0.5 : pressed ? 0.72 : 1 },
      ]}
    >
      {loading ? (
        <SelahSpinner size={20} color={p.accent} />
      ) : (
        <>
          <Ionicons name={icon} size={18} color={featured ? p.accent : p.ink2} />
          <WrapText text={label} style={[styles.authButtonText, { color: featured ? p.accent : p.ink2 }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  keyboardFrame: {
    flex: 1,
  },
  liftClip: {
    flex: 1,
    overflow: 'hidden',
  },
  liftBody: {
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
    fontFamily: 'Newsreader_300Light',
    fontSize: 34,
    lineHeight: 44,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  promptEm: {
    fontFamily: 'Newsreader_300Light_Italic',
  },
  helper: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 12,
  },

  // Name (centered moment)
  nameFieldWrap: {
    marginTop: 40,
    width: 260,
    alignSelf: 'center',
  },
  nameInputCentered: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 36,
    // No lineHeight — see customInput.
    letterSpacing: -0.4,
    textAlign: 'center',
    padding: 0,
    paddingTop: 4,
    paddingBottom: 12,
  },
  nameRuleCentered: {
    height: 1.5,
    borderRadius: 1,
  },
  namePlaceholder: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },

  // Subtle option boxes — faint fill + soft warm hairline; selected gets a soft accent wash
  optionList: {
    marginTop: 20,
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 0,
  },
  optionText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: 0.1,
  },
  optionCopy: {
    flex: 1,
  },
  optionDetail: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: 0.05,
    marginTop: 4,
  },
  optionDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 1.5,
    marginLeft: 16,
  },
  customWrap: {
    marginTop: 18,
  },
  customInput: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 22,
    // No lineHeight: on iOS a fixed line box on a single-line TextInput clips
    // Newsreader's deep descenders (y, g). Spacing comes from padding instead.
    padding: 0,
    paddingTop: 4,
    paddingBottom: 10,
    paddingHorizontal: 18, // lines the typed text up with the option labels above
  },
  customRule: {
    height: 1.5,
    borderRadius: 1,
  },

  // Personalization moment
  buildingText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 27,
    letterSpacing: -0.2,
    // WrapText inside a content-sized centered column needs a definite width
    // (see WrapText caution) — stretch and center via textAlign instead.
    alignSelf: 'stretch',
    textAlign: 'center',
  },
  // Step 5 — the reveal. Set in the same three faces as every other step
  // (light title, regular lead, italic helper) so nothing here reads as new.
  reveal: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  revealTitle: {
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -0.7,
  },
  revealBlock: { alignSelf: 'stretch', alignItems: 'center' },
  revealBody: {
    alignSelf: 'stretch',
    paddingHorizontal: 4,
    marginTop: 20,
  },
  revealBodyNext: {
    alignSelf: 'stretch',
    paddingHorizontal: 4,
    marginTop: 14,
  },
  // The reader's own answers, said back: same face, a weight up, darker ink.
  revealEm: { fontFamily: 'Newsreader_500Medium' },
  revealEyebrow: {
    alignSelf: 'stretch',
    marginTop: 40,
  },
  revealReading: {
    alignSelf: 'stretch',
    marginTop: 0,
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
  focusList: {
    marginTop: 8,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  focusItem: {
    // Stretch (not content-size): a centered content-width chain leaves the
    // value's wrap row with an indefinite width, and Yoga then reserves only
    // one line of height for a value that wraps — the next item overlaps it.
    alignSelf: 'stretch',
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
    alignSelf: 'stretch',
  },

  // Path ready
  readyTitle: {
    fontFamily: 'Newsreader_300Light',
    textAlign: 'center',
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -0.8,
    includeFontPadding: false,
    // Definite width for the WrapText row (see WrapText caution).
    alignSelf: 'stretch',
  },
  authActions: {
    alignSelf: 'stretch',
    gap: 11,
    marginTop: 34,
  },
  authButton: {
    minHeight: 54,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  authButtonText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 21,
    letterSpacing: 0.1,
    includeFontPadding: false,
    flexShrink: 1,
    textAlign: 'center',
  },
  guestLink: {
    alignSelf: 'stretch',
    minHeight: 30,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The quiet line beneath a primary button (Welcome's sign-in, step 5's
  // explore): clear air under the button, a step quieter so it reads as an
  // aside rather than a second CTA.
  welcomeSignIn: {
    alignSelf: 'stretch',
    minHeight: 30,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 16,
    alignItems: 'center',
  },
  welcomeSignInText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
    textAlign: 'center',
  },
  guestText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
    textAlign: 'center',
  },
  authError: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 2,
  },
  legalFooter: {
    paddingHorizontal: 28,
    paddingTop: 12,
    alignItems: 'center',
  },
  legal: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 360,
  },
  legalLink: {
    fontFamily: 'Newsreader_500Medium_Italic',
    textDecorationLine: 'underline',
  },

  // Footer CTA (quiet text link)
  footer: {
    paddingHorizontal: 28,
    paddingTop: 12,
    alignItems: 'center',
  },
  ctaButton: {
    alignSelf: 'center',
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaButtonText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: 0.1,
    includeFontPadding: false,
    flexShrink: 1,
    textAlign: 'center',
  },
  ctaFilled: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 38,
    borderRadius: 26,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  ctaFilledText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 17,
    lineHeight: 21,
    letterSpacing: 0.2,
    includeFontPadding: false,
    flexShrink: 1,
    textAlign: 'center',
  },
  ctaFilledArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 19,
    includeFontPadding: false,
  },
});
