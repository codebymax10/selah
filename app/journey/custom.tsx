import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { usePinScrollToEnd, useScreenKeyboardLift, useScreenKeyboardPad } from '@/lib/keyboardPad';
import WrapText from '@/components/WrapText';
import { useJourney } from '@/lib/useJourney';
import { track } from '@/lib/analytics';
import { dayReference, type Journey } from '@/lib/journey/types';
import { NativeTabBar } from '@/modules/liquid-glass';

// ─────────────────────────────────────────────────────────────────────────────
// Shape your own path — a dedicated composer reached from the catalogue. Tell
// Selah what you're walking through, hold to begin, watch it shape the plan, then
// confirm. Same warm-paper / gilt / terracotta language as the reading screen.
// ─────────────────────────────────────────────────────────────────────────────
const PAL = {
  light: {
    bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'] as const,
    bgFlat: '#FBF5EC',
    lamp: '#E6A258',
    lampCore: '#F2C277',
    ink: '#2A1B10',
    ink2: '#5A4632',
    ink3: '#8A7156',
    ink4: '#B6A088',
    gilt: '#A8662A',
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    hairline: 'rgba(74, 52, 32, 0.12)',
    field: 'rgba(168, 102, 42, 0.07)',
    fieldBorder: 'rgba(168, 102, 42, 0.24)',
    placeholder: '#A8927A',
    // the home's button language: soft terracotta-tint fill, terracotta hairline + text
    accent: '#B5622E',
    ctaFill: 'rgba(181, 98, 46, 0.10)',
    ctaBorder: 'rgba(181, 98, 46, 0.30)',
    accentGrad: ['#D08049', '#B5622E', '#9C4F1E'] as const,
    // the home "Continue reading" CTA: one solid terracotta fill, no gradient
    actionFill: '#BC7148',
    actionFillPressed: '#A86138',
    onAccent: '#FFF7EE',
    actionShadow: '#9A4E1C',
    shadow: '#7A4E22',
  },
  // By lamplight — same inks and gilt as the journey-day dark palette.
  dark: {
    bg: ['#171513', '#141210', '#111010'] as const,
    bgFlat: '#131211',
    lamp: '#C77A3C',
    lampCore: '#E8A75C',
    ink: '#F7F2E8',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    gilt: '#E8BF82',
    giltSoft: 'rgba(224, 184, 119, 0.46)',
    hairline: 'rgba(255, 255, 255, 0.17)',
    field: 'rgba(255, 255, 255, 0.05)',
    fieldBorder: 'rgba(224, 184, 119, 0.20)',
    placeholder: '#7F7666',
    accent: '#E0A672',
    ctaFill: 'rgba(255, 255, 255, 0.05)',
    ctaBorder: 'rgba(216, 155, 102, 0.36)',
    accentGrad: ['#E5AC72', '#D6935C', '#BC7844'] as const,
    actionFill: '#EFE4D2',
    actionFillPressed: '#E0D2B9',
    onAccent: '#2A1B10',
    actionShadow: '#6E3F18',
    shadow: '#000000',
  },
};

function usePal() {
  const scheme = useColorScheme() ?? 'light';
  return PAL[scheme];
}

const EXAMPLE_CHIPS = [
  'I feel anxious about the future',
  'I want to understand who Jesus is',
  "I’m learning to forgive someone",
  'I feel far from God',
];

type Mode =
  | { kind: 'compose' }
  | { kind: 'generating' }
  | { kind: 'reveal'; journey: Journey; reviseError?: string }
  | { kind: 'error'; message: string };

export default function CustomJourneyScreen() {
  const C = usePal();
  const scheme = useColorScheme() ?? 'light';
  const insets = useSafeInsets();
  const router = useRouter();
  const { active, buildCustom, reviseCustom, commit } = useJourney();

  const [focus, setFocus] = useState('');
  const [mode, setMode] = useState<Mode>({ kind: 'compose' });

  // Android hardware back mirrors the on-screen chevron: from the reveal (or
  // its error) return to compose instead of popping the screen and discarding
  // the plan the AI just generated.
  const hardwareBackRef = useRef<() => boolean>(() => false);
  hardwareBackRef.current = () => {
    if (mode.kind !== 'reveal' && mode.kind !== 'error') return false;
    setMode({ kind: 'compose' });
    return true;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => hardwareBackRef.current());
    return () => sub.remove();
  }, []);
  // Android keyboard pad (see lib/keyboardPad): the composer input auto-focuses,
  // and the suggestion list + "Shape my path" CTA below it must stay reachable
  // by scrolling while the keyboard is up. No pin-to-end — the focused input is
  // at the top of the content, not the bottom.
  const { padStyle } = useScreenKeyboardPad();

  // A dedicated, immersive flow — hide the tab bar while composing. Re-hides on
  // every focus (not just mount) so the bar stays hidden across pushes; the tab
  // screens restore it when you leave the flow.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    }, []),
  );

  function withReplaceGuard(proceed: () => void) {
    if (!active) {
      proceed();
      return;
    }
    Alert.alert(
      'Start a different journey?',
      `This replaces "${active.title}." Your progress on it will be lost.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: proceed },
      ],
    );
  }

  async function runGenerate(previousTitle?: string) {
    const text = focus.trim();
    if (!text) return;
    setMode({ kind: 'generating' });
    try {
      const journey = await buildCustom({ focus: text, previousTitle });
      track('custom_journey_generated', { day_count: journey.days.length });
      setMode({ kind: 'reveal', journey });
    } catch (e) {
      setMode({ kind: 'error', message: e instanceof Error ? e.message : 'Could not shape your journey. Please try again.' });
    }
  }

  function onSubmit() {
    runGenerate();
  }

  // Revise the previewed plan in place. Plays the same "shaping" lamp state, then
  // returns to the revised preview. On failure the current preview is kept.
  async function runRevise(current: Journey, instruction: string) {
    const text = instruction.trim();
    if (!text) return;
    setMode({ kind: 'generating' });
    try {
      const journey = await reviseCustom({ journey: current, instruction: text, focus: focus.trim() || undefined });
      setMode({ kind: 'reveal', journey });
    } catch (e) {
      setMode({
        kind: 'reveal',
        journey: current,
        reviseError: e instanceof Error ? e.message : 'Could not revise your journey. Please try again.',
      });
    }
  }

  function onBeginRevealed(journey: Journey) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    withReplaceGuard(() => {
      commit(journey);
      track('custom_journey_started', { day_count: journey.days.length });
      // Collapse the journey flow (this composer, the chooser behind it, and any
      // open day behind "Start a different journey") back to the root before
      // opening Day 1, so the back chevron returns Home — not a stale plan page.
      router.dismissAll();
      router.push('/journey/0');
    });
  }

  return (
    <View style={[styles.root, { backgroundColor: C.bgFlat }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <LinearGradient colors={C.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
      <Lamp generating={mode.kind === 'generating'} />

      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <Pressable
          onPress={() => (mode.kind === 'reveal' || mode.kind === 'error' ? setMode({ kind: 'compose' }) : router.back())}
          hitSlop={14}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Ionicons name="chevron-back" size={25} color={C.gilt} />
        </Pressable>
      </View>

      {mode.kind === 'generating' ? (
        <Generating />
      ) : mode.kind === 'reveal' ? (
        <Reveal
          journey={mode.journey}
          prompt={focus}
          insets={insets}
          reviseError={mode.reviseError}
          onBegin={() => onBeginRevealed(mode.journey)}
          onRevise={(instruction) => runRevise(mode.journey, instruction)}
        />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <Animated.View style={[styles.flex, padStyle]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          >
            <WrapText text={'Shape a path\nof your own'} style={[styles.heading, { color: C.ink }]} />
            <WrapText
              text="Tell Selah what you’re walking through, and it builds a reading path made for you."
              style={[styles.sub, { color: C.ink3 }]}
            />

            <TextInput
              value={focus}
              onChangeText={setFocus}
              placeholder="In your own words…"
              placeholderTextColor={C.placeholder}
              selectionColor={C.gilt}
              autoFocus
              multiline
              style={[styles.input, { color: C.ink, backgroundColor: C.field, borderColor: C.fieldBorder }]}
              textAlignVertical="top"
            />
            <View style={styles.suggestHead}>
              <View style={[styles.suggestTick, { backgroundColor: C.gilt }]} />
              <Text style={[styles.suggestLabel, { color: C.gilt }]}>TRY A STARTING POINT</Text>
            </View>
            <View style={styles.suggestList}>
              {EXAMPLE_CHIPS.map((c, i) => (
                <Pressable
                  key={c}
                  onPress={() => { Haptics.selectionAsync(); setFocus(c); }}
                  style={({ pressed }) => [
                    styles.suggestRow,
                    i > 0 && { borderTopColor: C.hairline, borderTopWidth: StyleSheet.hairlineWidth },
                    { opacity: pressed ? 0.55 : 1 },
                  ]}
                >
                  <WrapText text={c} style={[styles.suggestText, { color: C.ink }]} />
                  <Ionicons name="add" size={18} color={C.gilt} />
                </Pressable>
              ))}
            </View>
            <Pressable
              onPress={onSubmit}
              disabled={!focus.trim()}
              style={({ pressed }) => [
                styles.cta,
                { backgroundColor: C.ctaFill, borderColor: C.ctaBorder, opacity: !focus.trim() ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.ctaText, { color: C.accent }]}>Shape my path</Text>
              <Text style={[styles.ctaArrow, { color: C.accent }]}>→</Text>
            </Pressable>
            {mode.kind === 'error' && <WrapText text={mode.message} style={[styles.error, { color: C.gilt }]} />}
          </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

// The lamp glow; swells while generating (the "suspense" breath).
function Lamp({ generating }: { generating: boolean }) {
  const C = usePal();
  // In the dark the lamp is the light source, not an accent — full strength,
  // matching the journey-day screen's dark lamp.
  const dark = useColorScheme() === 'dark';
  const breath = useSharedValue(0.7);
  useEffect(() => {
    breath.value = withRepeat(
      withTiming(1, { duration: generating ? 1800 : 4200, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => cancelAnimation(breath);
  }, [generating, breath]);
  const lampStyle = useAnimatedStyle(() => ({ opacity: (0.5 + breath.value * 0.5) * (dark ? 1 : generating ? 0.85 : 0.5) }));
  const coreStyle = useAnimatedStyle(() => ({ opacity: (0.5 + breath.value * 0.5) * (dark ? 1 : generating ? 0.9 : 0.55) }));
  return (
    <>
      <Animated.View style={[styles.lamp, { backgroundColor: C.lamp, shadowColor: C.lamp }, lampStyle]} pointerEvents="none" />
      <Animated.View style={[styles.lampCore, { backgroundColor: C.lampCore, shadowColor: C.lampCore }, coreStyle]} pointerEvents="none" />
    </>
  );
}

function Generating() {
  const C = usePal();
  return (
    <View style={styles.center}>
      <Text style={[styles.generatingText, { color: C.ink2 }]}>Shaping your journey…</Text>
      <Ornament />
    </View>
  );
}

function Reveal({
  journey,
  prompt,
  insets,
  reviseError,
  onBegin,
  onRevise,
}: {
  journey: Journey;
  prompt: string;
  insets: { bottom: number };
  reviseError?: string;
  onBegin: () => void;
  onRevise: (instruction: string) => void;
}) {
  const C = usePal();
  // Open the edit field automatically when returning from a failed revision, so
  // the error has somewhere to live and the reader can retry.
  const [editing, setEditing] = useState(!!reviseError);
  const [instruction, setInstruction] = useState('');
  // Android keyboard lift (see lib/keyboardPad): the revise field sits at the
  // bottom of the plan, so pin the scroll to the end while it is focused.
  const { liftStyle, keyboardHeight, onViewportLayout, onContentSizeChange } =
    useScreenKeyboardLift();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const editFocused = useSharedValue(false);
  usePinScrollToEnd(keyboardHeight, scrollRef, editFocused);

  function submit() {
    const text = instruction.trim();
    if (!text) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onRevise(text);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <View style={[styles.flex, styles.keyboardClip]}>
      <Animated.View style={[styles.flex, liftStyle]}>
      <Animated.ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onLayout={onViewportLayout}
        onContentSizeChange={onContentSizeChange}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
      >
        <Text style={[styles.revealKicker, { color: C.gilt }]}>YOUR JOURNEY</Text>
        <WrapText text={journey.title} style={[styles.revealTitle, { color: C.ink }]} />
        <WrapText text={journey.subtitle} style={[styles.revealSubtitle, { color: C.ink2 }]} />
        <Ornament />

        <View style={styles.dayList}>
          {journey.days.map((d, i) => (
            <View key={d.index} style={[styles.dayRow, { borderColor: C.hairline }]}>
              <Text style={[styles.dayNum, { color: C.gilt }]}>{i + 1}</Text>
              <View style={styles.flex}>
                <WrapText text={d.theme} style={[styles.dayTheme, { color: C.ink }]} />
                <Text style={[styles.dayRef, { color: C.ink3 }]}>{dayReference(d)}</Text>
              </View>
            </View>
          ))}
        </View>

        <Pressable
          onPress={onBegin}
          style={({ pressed }) => [styles.beginShadow, { shadowColor: C.accent }, pressed && styles.beginPressed]}
        >
          {({ pressed }) => (
            <View style={[styles.begin, { backgroundColor: pressed ? C.actionFillPressed : C.actionFill }]}>
              <Text style={[styles.beginText, { color: C.onAccent }]}>Begin journey</Text>
              <Ionicons name="arrow-forward" size={17} color={C.onAccent} />
            </View>
          )}
        </Pressable>

        {editing ? (
          <View style={styles.editWrap}>
            <View style={styles.editFieldRow}>
              <TextInput
                value={instruction}
                onChangeText={setInstruction}
                onFocus={() => { editFocused.value = true; }}
                onBlur={() => { editFocused.value = false; }}
                placeholder="Tell Selah what to change…"
                placeholderTextColor={C.placeholder}
                selectionColor={C.gilt}
                autoFocus
                multiline
                style={[styles.editInput, { color: C.ink, backgroundColor: C.field, borderColor: C.fieldBorder }]}
                textAlignVertical="top"
              />
              <Pressable
                onPress={submit}
                disabled={!instruction.trim()}
                style={({ pressed }) => [
                  styles.editSend,
                  { backgroundColor: instruction.trim() ? C.accent : C.ctaFill, borderColor: C.ctaBorder, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Ionicons name="arrow-forward" size={18} color={instruction.trim() ? C.onAccent : C.accent} />
              </Pressable>
            </View>
            {reviseError && <WrapText text={reviseError} style={[styles.editError, { color: C.gilt }]} />}
            <Pressable onPress={() => setEditing(false)} hitSlop={8} style={styles.editCancel}>
              <Text style={[styles.revealLinkMuted, { color: C.ink4 }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.revealLinks}>
            <Pressable onPress={() => setEditing(true)} hitSlop={8}>
              <Text style={[styles.revealLink, { color: C.gilt }]}>Edit this journey</Text>
            </Pressable>
          </View>
        )}
      </Animated.ScrollView>
      </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Ornament() {
  const C = usePal();
  return (
    <View style={styles.ornament}>
      <View style={[styles.ornRule, { backgroundColor: C.giltSoft }]} />
      <View style={[styles.ornLozenge, { borderColor: C.gilt }]} />
      <View style={[styles.ornRule, { backgroundColor: C.giltSoft }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  keyboardClip: { overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },

  lamp: {
    position: 'absolute', top: -64, alignSelf: 'center', width: 64, height: 64, borderRadius: 32,
    shadowOpacity: 0.6, shadowRadius: 140, shadowOffset: { width: 0, height: 168 },
  },
  lampCore: {
    position: 'absolute', top: -48, alignSelf: 'center', width: 30, height: 30, borderRadius: 15,
    shadowOpacity: 0.8, shadowRadius: 84, shadowOffset: { width: 0, height: 150 },
  },

  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingBottom: 2 },
  backBtn: { width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' },

  content: { paddingHorizontal: 24, paddingTop: 12 },

  heading: {
    fontFamily: 'Newsreader_300Light', fontSize: 34, lineHeight: 41, letterSpacing: -0.5,
    textAlign: 'center', marginTop: 8, includeFontPadding: false,
  },
  sub: {
    fontFamily: 'Newsreader_400Regular', fontSize: 16, lineHeight: 24, textAlign: 'center',
    marginTop: 14, marginBottom: 8, paddingHorizontal: 8,
  },

  input: {
    minHeight: 120, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 15,
    fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18, lineHeight: 26, marginTop: 18,
  },
  // Suggestions — a tidy, aligned list under a gilt eyebrow, not scattered pills
  suggestHead: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 24, marginBottom: 2 },
  suggestTick: { width: 16, height: 1.5, borderRadius: 1 },
  suggestLabel: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  suggestList: { marginTop: 6 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 14 },
  suggestText: { flex: 1, fontFamily: 'Newsreader_400Regular', fontSize: 16, lineHeight: 22 },

  // The action — the home's "continue reading" button design
  cta: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, marginTop: 28,
  },
  ctaText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, letterSpacing: 0.2, includeFontPadding: false },
  ctaArrow: { fontFamily: 'Newsreader_400Regular', fontSize: 15, includeFontPadding: false },

  error: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 18 },

  // Generating
  generatingText: { fontFamily: 'Newsreader_300Light_Italic', fontSize: 26, letterSpacing: -0.2, textAlign: 'center' },

  // Reveal
  revealKicker: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 3.2, textAlign: 'center' },
  revealTitle: {
    fontFamily: 'Newsreader_300Light', fontSize: 38, lineHeight: 45, letterSpacing: -0.5,
    textAlign: 'center', marginTop: 16, includeFontPadding: false,
  },
  revealSubtitle: { fontFamily: 'Newsreader_400Regular', fontSize: 16.5, lineHeight: 26, textAlign: 'center', marginTop: 14, paddingHorizontal: 12 },
  dayList: { marginTop: 26 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  dayNum: { fontFamily: 'Newsreader_500Medium_Italic', fontSize: 16, width: 18, textAlign: 'center' },
  dayTheme: { fontFamily: 'Newsreader_400Regular', fontSize: 18, lineHeight: 24 },
  dayRef: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 1, marginTop: 3, textTransform: 'uppercase' },
  beginShadow: { borderRadius: 28, marginTop: 30, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  beginPressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  begin: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, height: 56, borderRadius: 28, overflow: 'hidden' },
  beginText: { fontFamily: 'Newsreader_500Medium', fontSize: 16, letterSpacing: 0.2, includeFontPadding: false },
  revealLinks: { alignItems: 'center', gap: 16, marginTop: 22 },
  revealLink: { fontFamily: 'Newsreader_500Medium', fontSize: 15 },
  revealLinkMuted: { fontFamily: 'Newsreader_400Regular', fontSize: 14 },

  // Edit this journey — an inline composer that revises the preview in place
  editWrap: { marginTop: 24 },
  editFieldRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  editInput: {
    flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 15, paddingVertical: 13, fontFamily: 'Newsreader_400Regular', fontSize: 16, lineHeight: 22,
  },
  editSend: {
    width: 48, height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center',
  },
  editError: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 13.5, lineHeight: 19, textAlign: 'center', marginTop: 14 },
  editCancel: { alignSelf: 'center', marginTop: 16 },

  ornament: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 22 },
  ornRule: { width: 28, height: StyleSheet.hairlineWidth },
  ornLozenge: { width: 6, height: 6, borderWidth: 1, transform: [{ rotate: '45deg' }] },
});
