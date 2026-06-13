import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {
  completedCount,
  currentDayIndex,
  dayReference,
  type Journey,
} from '@/lib/journey/types';

// ─────────────────────────────────────────────────────────────────────────────
// The journey is the home's hero — one elevated card in the onboarding surface
// language (faint ivory fill, a warm hairline, a soft shadow), carrying the
// day's reading in large light Newsreader and the home's single solid terracotta
// action. The other cards stay quiet so this one reads as the focal object.
// ─────────────────────────────────────────────────────────────────────────────
const palette = {
  light: {
    card: 'rgba(255, 251, 244, 0.66)',
    cardBorder: 'rgba(74, 52, 32, 0.10)',
    shadow: '#3A2716',
    track: 'rgba(74, 52, 32, 0.10)',
    ink: '#2C1E13',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentPressed: '#A4551F',
    onAccent: '#FBF6EE',
  },
  dark: {
    card: 'rgba(255, 255, 255, 0.07)',
    cardBorder: 'rgba(255, 255, 255, 0.09)',
    shadow: '#000000',
    track: 'rgba(255, 255, 255, 0.10)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentPressed: '#B96834',
    onAccent: '#23170C',
  },
} as const;

type Pal = (typeof palette)[keyof typeof palette];

type Props = {
  active: Journey | null;
  hasHistory: boolean;
  isGuest: boolean;
  loading?: boolean;
  onContinue: (dayIndex: number) => void;
  onGenerate: () => Promise<unknown>;
  onSignIn: () => void;
};

export default function JourneySpine({
  active,
  hasHistory,
  isGuest,
  loading,
  onContinue,
  onGenerate,
  onSignIn,
}: Props) {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const reduceMotion = useReducedMotion();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = generating || (!!loading && !active);

  const pulse = useSharedValue(0.4);
  useEffect(() => {
    if (busy && !reduceMotion) {
      pulse.value = withRepeat(withTiming(1, { duration: 820, easing: Easing.inOut(Easing.quad) }), -1, true);
    } else {
      pulse.value = 0.5;
    }
  }, [busy, reduceMotion, pulse]);

  async function runGenerate() {
    if (generating) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setError(null);
    setGenerating(true);
    try {
      await onGenerate();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not shape your journey. Please try again.');
    } finally {
      setGenerating(false);
    }
  }

  const eyebrow = active
    ? 'YOUR JOURNEY'
    : isGuest
      ? 'YOUR JOURNEY AWAITS'
      : hasHistory
        ? 'WHAT’S NEXT'
        : 'BEGIN YOUR JOURNEY';

  return (
    <View style={styles.zone}>
      <View style={[styles.card, { backgroundColor: p.card, borderColor: p.cardBorder, shadowColor: p.shadow }]}>
        <View style={styles.eyebrowRow}>
          <View style={[styles.tick, { backgroundColor: p.accent }]} />
          <Text style={[styles.eyebrow, { color: p.ink3 }]}>{eyebrow}</Text>
        </View>

        {busy ? (
          <BusyBody p={p} pulse={pulse} label={generating ? 'Shaping your journey…' : 'Your journey'} />
        ) : active ? (
          <ActiveBody p={p} journey={active} onContinue={onContinue} />
        ) : isGuest ? (
          <InviteBody
            p={p}
            title="A path made for you"
            body="Sign in and Selah will shape a personal reading journey from what you shared."
            cta="Sign in to begin"
            onPress={() => { Haptics.selectionAsync(); onSignIn(); }}
          />
        ) : (
          <InviteBody
            p={p}
            title={hasHistory ? 'Ready for what’s next' : 'A path made for you'}
            body={
              hasHistory
                ? 'Selah will shape your next journey from where you’ve been.'
                : 'Selah will shape a personal reading journey from what you shared — a little each day.'
            }
            cta={hasHistory ? 'Begin the next journey' : 'Shape my journey'}
            onPress={runGenerate}
          />
        )}

        {error && <Text style={[styles.error, { color: p.accent }]}>{error}</Text>}
      </View>
    </View>
  );
}

function ActiveBody({
  p,
  journey,
  onContinue,
}: {
  p: Pal;
  journey: Journey;
  onContinue: (dayIndex: number) => void;
}) {
  const total = journey.days.length;
  const done = completedCount(journey);
  const idx = currentDayIndex(journey);
  const day = journey.days[idx];
  const progress = total > 0 ? done / total : 0;
  const dayLabel = done === 0 ? 'Begin Day 1' : `Continue · Day ${idx + 1}`;

  return (
    <>
      <Text style={[styles.theme, { color: p.ink }]} numberOfLines={3}>
        {day.theme}
      </Text>
      <Text style={[styles.meta, { color: p.ink4 }]}>
        {`DAY ${idx + 1} OF ${total}  ·  ${dayReference(day).toUpperCase()}`}
      </Text>

      <View style={[styles.track, { backgroundColor: p.track }]}>
        <View style={[styles.trackFill, { backgroundColor: p.accent, width: `${Math.max(progress * 100, 4)}%` }]} />
      </View>

      <CtaButton
        p={p}
        label={dayLabel}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onContinue(idx); }}
      />
    </>
  );
}

function InviteBody({
  p,
  title,
  body,
  cta,
  onPress,
}: {
  p: Pal;
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <>
      <Text style={[styles.theme, { color: p.ink }]}>{title}</Text>
      <Text style={[styles.invite, { color: p.ink2 }]}>{body}</Text>
      <CtaButton p={p} label={cta} onPress={onPress} />
    </>
  );
}

function BusyBody({ p, pulse, label }: { p: Pal; pulse: { value: number }; label: string }) {
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <View style={styles.busy}>
      <Text style={[styles.busyText, { color: p.ink2 }]}>{label}</Text>
      <Animated.View style={[styles.busyRule, { backgroundColor: p.accent }, pulseStyle]} />
    </View>
  );
}

// The one solid action on the home — full-width terracotta, a soft warm shadow.
function CtaButton({ p, label, onPress }: { p: Pal; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cta,
        { backgroundColor: pressed ? p.accentPressed : p.accent, shadowColor: p.accent },
      ]}
    >
      <Text style={[styles.ctaText, { color: p.onAccent }]}>{label}</Text>
      <Text style={[styles.ctaArrow, { color: p.onAccent }]}>→</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  zone: {
    marginTop: 26,
    marginHorizontal: 24,
  },
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 24,
    shadowOpacity: 0.10,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  tick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  eyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.4,
  },
  theme: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.6,
    marginTop: 15,
    includeFontPadding: false,
  },
  meta: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: 14,
  },
  track: {
    height: 3,
    borderRadius: 2,
    marginTop: 18,
    overflow: 'hidden',
  },
  trackFill: {
    height: 3,
    borderRadius: 2,
  },
  invite: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 27,
    marginTop: 12,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 54,
    borderRadius: 27,
    marginTop: 24,
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  ctaText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  ctaArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    includeFontPadding: false,
  },
  busy: {
    paddingVertical: 12,
  },
  busyText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 24,
    letterSpacing: -0.2,
    marginTop: 12,
  },
  busyRule: {
    width: 48,
    height: 1.5,
    borderRadius: 1,
    marginTop: 18,
  },
  error: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 14,
  },
});
