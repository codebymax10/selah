import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import HoldToBegin from '@/components/HoldToBegin';
import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import { useJourney } from '@/lib/useJourney';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { dayReference, type Journey } from '@/lib/journey/types';

// Light-locked palette, matching app/journey/[day].tsx (light) + onboarding.
const C = {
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
  card: '#FFFDF8',
  cardBorder: 'rgba(120, 80, 40, 0.16)',
  field: 'rgba(168, 102, 42, 0.07)',
  fieldBorder: 'rgba(168, 102, 42, 0.24)',
  placeholder: '#A8927A',
  chip: 'rgba(168, 102, 42, 0.08)',
  chipBorder: 'rgba(168, 102, 42, 0.22)',
  accentGrad: ['#D8814A', '#C56A30', '#AC551E'] as const,
  onAccent: '#FFF7EE',
  actionShadow: '#9A4E1C',
  shadow: '#7A4E22',
};

const EXAMPLE_CHIPS = [
  'I feel anxious about the future',
  'I want to understand who Jesus is',
  "I’m learning to forgive someone",
  'I feel far from God',
];

type Mode =
  | { kind: 'select' }
  | { kind: 'generating' }
  | { kind: 'reveal'; journey: Journey }
  | { kind: 'error'; message: string };

export default function NewJourneyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { active, buildCustom, commit, startStarter } = useJourney();
  const { user } = useAuth();
  const { exitGuest } = useGate();

  const [focus, setFocus] = useState('');
  const [mode, setMode] = useState<Mode>({ kind: 'select' });

  // Run `proceed` directly, or behind a replace-warning if a journey is active.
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

  function onPickStarter(key: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    withReplaceGuard(async () => {
      try {
        await startStarter(key);
        router.replace('/journey/0');
      } catch {
        setMode({ kind: 'error', message: 'Could not start that journey. Please try again.' });
      }
    });
  }

  async function runGenerate(previousTitle?: string) {
    const text = focus.trim();
    if (!text) return;
    setMode({ kind: 'generating' });
    try {
      const journey = await buildCustom({ focus: text, previousTitle });
      setMode({ kind: 'reveal', journey });
    } catch (e) {
      setMode({ kind: 'error', message: e instanceof Error ? e.message : 'Could not shape your journey. Please try again.' });
    }
  }

  function onHoldComplete() {
    if (!user) {
      Alert.alert(
        'Sign in to continue',
        'Sign in to shape a journey in your own words. Starters are always free.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Sign in', onPress: () => exitGuest() },
        ],
      );
      return;
    }
    runGenerate();
  }

  function onBeginRevealed(journey: Journey) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    withReplaceGuard(() => {
      commit(journey);
      router.replace('/journey/0');
    });
  }

  return (
    <View style={[styles.root, { backgroundColor: C.bgFlat }]}>
      <StatusBar style="dark" />
      <LinearGradient colors={C.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
      <Lamp generating={mode.kind === 'generating'} />

      {/* Back chevron */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={() => (mode.kind === 'reveal' ? setMode({ kind: 'select' }) : router.back())}
          hitSlop={14}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={25} color={C.ink2} />
        </Pressable>
      </View>

      {mode.kind === 'generating' ? (
        <Generating />
      ) : mode.kind === 'reveal' ? (
        <Reveal
          journey={mode.journey}
          insets={insets}
          onBegin={() => onBeginRevealed(mode.journey)}
          onShapeDifferent={() => runGenerate(mode.journey.title)}
          onEdit={() => setMode({ kind: 'select' })}
        />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          >
            <Text style={[styles.kicker, { color: C.gilt }]}>BEGIN YOUR JOURNEY</Text>
            <Text style={[styles.heading, { color: C.ink }]}>What do you want to walk through?</Text>

            {/* Starter grid */}
            <View style={styles.grid}>
              {STARTER_JOURNEYS.map(s => (
                <Pressable
                  key={s.key}
                  onPress={() => onPickStarter(s.key)}
                  style={({ pressed }) => [
                    styles.starter,
                    { backgroundColor: C.card, borderColor: C.cardBorder, shadowColor: C.shadow, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Ionicons name={s.icon as keyof typeof Ionicons.glyphMap} size={20} color={C.gilt} />
                  <Text style={[styles.starterTitle, { color: C.ink }]} numberOfLines={2}>{s.title}</Text>
                  <Text style={[styles.starterBlurb, { color: C.ink3 }]} numberOfLines={2}>{s.blurb}</Text>
                  <Text style={[styles.starterMeta, { color: C.ink4 }]}>{s.days.length} DAYS</Text>
                </Pressable>
              ))}
            </View>

            {/* Custom */}
            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: C.hairline }]} />
              <Text style={[styles.dividerText, { color: C.ink4 }]}>OR IN YOUR OWN WORDS</Text>
              <View style={[styles.dividerLine, { backgroundColor: C.hairline }]} />
            </View>

            {user ? (
              <>
                <TextInput
                  value={focus}
                  onChangeText={setFocus}
                  placeholder="Tell Selah what you're walking through…"
                  placeholderTextColor={C.placeholder}
                  selectionColor={C.gilt}
                  multiline
                  style={[styles.input, { color: C.ink, backgroundColor: C.field, borderColor: C.fieldBorder }]}
                  textAlignVertical="top"
                />
                <View style={styles.chips}>
                  {EXAMPLE_CHIPS.map(c => (
                    <Pressable
                      key={c}
                      onPress={() => { Haptics.selectionAsync(); setFocus(c); }}
                      style={[styles.chipBtn, { backgroundColor: C.chip, borderColor: C.chipBorder }]}
                    >
                      <Text style={[styles.chipText, { color: C.gilt }]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.holdWrap}>
                  <HoldToBegin label="Hold to begin" onComplete={onHoldComplete} disabled={!focus.trim()} />
                  <Text style={[styles.holdHint, { color: C.ink4 }]}>Press and hold</Text>
                </View>
              </>
            ) : (
              <Pressable
                onPress={() => { Haptics.selectionAsync(); exitGuest(); }}
                style={({ pressed }) => [styles.signInBtn, { borderColor: C.fieldBorder, backgroundColor: C.field, opacity: pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="lock-closed-outline" size={15} color={C.gilt} />
                <Text style={[styles.signInText, { color: C.gilt }]}>Sign in to shape a journey in your own words</Text>
              </Pressable>
            )}

            {mode.kind === 'error' && (
              <Text style={[styles.error, { color: C.gilt }]}>{mode.message}</Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

// The lamp glow; swells while generating (the "suspense" breath).
function Lamp({ generating }: { generating: boolean }) {
  const breath = useSharedValue(0.7);
  // Always breathing; a faster, deeper swell while generating reads as "working".
  useEffect(() => {
    breath.value = withRepeat(
      withTiming(1, { duration: generating ? 1800 : 4200, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => cancelAnimation(breath);
  }, [generating, breath]);
  const lampStyle = useAnimatedStyle(() => ({ opacity: (0.5 + breath.value * 0.5) * (generating ? 0.85 : 0.5) }));
  const coreStyle = useAnimatedStyle(() => ({ opacity: (0.5 + breath.value * 0.5) * (generating ? 0.9 : 0.55) }));
  return (
    <>
      <Animated.View style={[styles.lamp, { backgroundColor: C.lamp, shadowColor: C.lamp }, lampStyle]} pointerEvents="none" />
      <Animated.View style={[styles.lampCore, { backgroundColor: C.lampCore, shadowColor: C.lampCore }, coreStyle]} pointerEvents="none" />
    </>
  );
}

function Generating() {
  return (
    <View style={styles.center}>
      <Text style={[styles.generatingText, { color: C.ink2 }]}>Shaping your journey…</Text>
      <Ornament />
    </View>
  );
}

function Reveal({
  journey,
  insets,
  onBegin,
  onShapeDifferent,
  onEdit,
}: {
  journey: Journey;
  insets: { bottom: number };
  onBegin: () => void;
  onShapeDifferent: () => void;
  onEdit: () => void;
}) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
    >
      <Text style={[styles.kicker, { color: C.gilt }]}>YOUR JOURNEY</Text>
      <Text style={[styles.revealTitle, { color: C.ink }]}>{journey.title}</Text>
      <Text style={[styles.revealSubtitle, { color: C.ink2 }]}>{journey.subtitle}</Text>
      <Ornament />

      <View style={styles.dayList}>
        {journey.days.map((d, i) => (
          <View key={d.index} style={[styles.dayRow, { borderColor: C.hairline }]}>
            <Text style={[styles.dayNum, { color: C.gilt }]}>{i + 1}</Text>
            <View style={styles.flex}>
              <Text style={[styles.dayTheme, { color: C.ink }]}>{d.theme}</Text>
              <Text style={[styles.dayRef, { color: C.ink3 }]}>{dayReference(d)}</Text>
            </View>
          </View>
        ))}
      </View>

      <Pressable
        onPress={onBegin}
        style={({ pressed }) => [styles.beginShadow, { shadowColor: C.actionShadow }, pressed && styles.beginPressed]}
      >
        <LinearGradient colors={C.accentGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.begin}>
          <Text style={[styles.beginText, { color: C.onAccent }]}>Begin journey</Text>
          <Ionicons name="arrow-forward" size={17} color={C.onAccent} />
        </LinearGradient>
      </Pressable>

      <View style={styles.revealLinks}>
        <Pressable onPress={onShapeDifferent} hitSlop={8}><Text style={[styles.revealLink, { color: C.gilt }]}>Shape a different one</Text></Pressable>
        <Pressable onPress={onEdit} hitSlop={8}><Text style={[styles.revealLinkMuted, { color: C.ink4 }]}>Edit my words</Text></Pressable>
      </View>
    </ScrollView>
  );
}

function Ornament() {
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },

  lamp: {
    position: 'absolute', top: -64, alignSelf: 'center', width: 64, height: 64, borderRadius: 32,
    shadowOpacity: 0.6, shadowRadius: 140, shadowOffset: { width: 0, height: 168 },
  },
  lampCore: {
    position: 'absolute', top: -48, alignSelf: 'center', width: 30, height: 30, borderRadius: 15,
    shadowOpacity: 0.8, shadowRadius: 84, shadowOffset: { width: 0, height: 150 },
  },

  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingBottom: 4 },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },

  content: { paddingHorizontal: 24, paddingTop: 8 },
  kicker: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 3.2, textAlign: 'center' },
  heading: {
    fontFamily: 'Newsreader_300Light', fontSize: 32, lineHeight: 40, letterSpacing: -0.4,
    textAlign: 'center', marginTop: 14, marginBottom: 26, includeFontPadding: false,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  starter: {
    width: '48%', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 8,
    shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
  },
  starterTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 18, lineHeight: 23, marginTop: 2 },
  starterBlurb: { fontFamily: 'Newsreader_400Regular', fontSize: 13.5, lineHeight: 18 },
  starterMeta: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 1.6, marginTop: 2 },

  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 30, marginBottom: 18 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontFamily: 'Newsreader_500Medium', fontSize: 10, letterSpacing: 2 },

  input: {
    minHeight: 96, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 14,
    fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18, lineHeight: 26,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chipBtn: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontFamily: 'Newsreader_400Regular', fontSize: 13.5 },

  holdWrap: { marginTop: 24, gap: 8 },
  holdHint: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 13, textAlign: 'center' },

  signInBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, height: 56, borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18,
  },
  signInText: { fontFamily: 'Newsreader_500Medium', fontSize: 14.5, textAlign: 'center' },

  error: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 18 },

  // Generating
  generatingText: { fontFamily: 'Newsreader_300Light_Italic', fontSize: 26, letterSpacing: -0.2, textAlign: 'center' },

  // Reveal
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

  // Ornament
  ornament: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 22 },
  ornRule: { width: 28, height: StyleSheet.hairlineWidth },
  ornLozenge: { width: 6, height: 6, borderWidth: 1, transform: [{ rotate: '45deg' }] },
});
