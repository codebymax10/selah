import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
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

// The hero is the screen's one elevated focal object: an espresso plate (opaque
// warm-dark panel, the only thing here that carries a deep shadow) framed in
// gilt, carrying the journey in cream Newsreader, with a solid terracotta action
// band fused at its base. It sits a clear step above the translucent prayer card.
const palette = {
  light: {
    plate: ['#3A2616', '#2C1B0D', '#221406'] as [string, string, string],
    glow: '#B5622E',
    gilt: '#D9A36B',
    giltFrame: 'rgba(217, 163, 107, 0.30)',
    track: 'rgba(247, 238, 223, 0.16)',
    ink: '#F7EEDF',
    ink2: '#E4D3BC',
    ink3: '#B79B7C',
    accent: '#C4733C',
    accentPressed: '#B0632F',
    onAccent: '#FBF1E6',
    shadow: '#2A1B0D',
  },
  dark: {
    plate: ['#3B2817', '#2E1D0F', '#241608'] as [string, string, string],
    glow: '#D89A5A',
    gilt: '#C8955F',
    giltFrame: 'rgba(217, 169, 113, 0.26)',
    track: 'rgba(247, 238, 223, 0.14)',
    ink: '#F7EEDF',
    ink2: '#DDCBB3',
    ink3: '#A98F71',
    accent: '#CE7B45',
    accentPressed: '#B96834',
    onAccent: '#23170C',
    shadow: '#000000',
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

export default function JourneyHero({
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
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Treat hydration the same as generation: a calm pulse, no premature invite.
  const busy = generating || (!!loading && !active);

  const pulse = useSharedValue(0.4);
  useEffect(() => {
    if (busy) {
      pulse.value = withRepeat(
        withTiming(1, { duration: 820, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      );
    } else {
      pulse.value = 0.4;
    }
  }, [busy, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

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
      {/* The warm bloom behind the plate. */}
      <View
        style={[styles.glow, { backgroundColor: p.glow, shadowColor: p.glow }]}
        pointerEvents="none"
      />

      <View style={[styles.plateShadow, { shadowColor: p.shadow }]}>
        <LinearGradient colors={p.plate} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.plate}>
          {/* Eyebrow */}
          <View style={styles.eyebrowRow}>
            <View style={[styles.tick, { backgroundColor: p.gilt }]} />
            <Text style={[styles.eyebrow, { color: p.gilt }]}>{eyebrow}</Text>
          </View>

          {busy ? (
            <GeneratingBody p={p} pulseStyle={pulseStyle} label={generating ? 'Shaping your journey…' : 'Your journey'} />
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

          {error && <Text style={[styles.error, { color: p.gilt }]}>{error}</Text>}

          {/* Gilt inner frame. */}
          <View style={[styles.frame, { borderColor: p.giltFrame }]} pointerEvents="none" />
        </LinearGradient>
      </View>
    </View>
  );
}

function GeneratingBody({
  p,
  pulseStyle,
  label,
}: {
  p: Pal;
  pulseStyle: { opacity: number };
  label: string;
}) {
  return (
    <View style={styles.generating}>
      <Text style={[styles.generatingText, { color: p.ink2 }]}>{label}</Text>
      <Animated.View style={[styles.generatingRule, { backgroundColor: p.gilt }, pulseStyle]} />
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
      <Text style={[styles.title, { color: p.ink }]} numberOfLines={3}>
        {journey.title}
      </Text>

      <View style={styles.dayRow}>
        <Text style={[styles.dayKicker, { color: p.ink3 }]}>
          DAY {idx + 1} OF {total}
        </Text>
        <Text style={[styles.dayRef, { color: p.ink3 }]}>{dayReference(day)}</Text>
      </View>
      <Text style={[styles.dayTheme, { color: p.ink2 }]} numberOfLines={2}>
        {day.theme}
      </Text>

      {/* Progress track */}
      <View style={[styles.track, { backgroundColor: p.track }]}>
        <View style={[styles.trackFill, { backgroundColor: p.gilt, width: `${Math.max(progress * 100, 3)}%` }]} />
      </View>

      <Pressable
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onContinue(idx); }}
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: pressed ? p.accentPressed : p.accent },
        ]}
      >
        <Text style={[styles.actionText, { color: p.onAccent }]}>{dayLabel}</Text>
        <Text style={[styles.actionArrow, { color: p.onAccent }]}>→</Text>
      </Pressable>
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
      <Text style={[styles.title, { color: p.ink }]}>{title}</Text>
      <Text style={[styles.invite, { color: p.ink2 }]}>{body}</Text>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: pressed ? p.accentPressed : p.accent, marginTop: 18 },
        ]}
      >
        <Text style={[styles.actionText, { color: p.onAccent }]}>{cta}</Text>
        <Text style={[styles.actionArrow, { color: p.onAccent }]}>→</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  zone: {
    marginTop: 24,
    marginHorizontal: 24,
  },
  glow: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: 24,
    bottom: 8,
    borderRadius: 80,
    opacity: 0.06,
    shadowOpacity: 0.5,
    shadowRadius: 36,
    shadowOffset: { width: 0, height: 16 },
  },
  plateShadow: {
    borderRadius: 24,
    shadowOpacity: 0.26,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  plate: {
    borderRadius: 24,
    overflow: 'hidden',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
  },
  frame: {
    position: 'absolute',
    top: 9,
    left: 9,
    right: 9,
    bottom: 9,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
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
    letterSpacing: 2.6,
  },
  title: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: -0.5,
    marginTop: 14,
    includeFontPadding: false,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  dayKicker: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2,
  },
  dayRef: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 1.4,
  },
  dayTheme: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 18,
    lineHeight: 26,
    marginTop: 8,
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
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 50,
    borderRadius: 25,
    marginTop: 20,
  },
  actionText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  actionArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    includeFontPadding: false,
  },
  generating: {
    alignItems: 'flex-start',
    paddingVertical: 18,
  },
  generatingText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 22,
    letterSpacing: -0.2,
  },
  generatingRule: {
    width: 48,
    height: 1.5,
    borderRadius: 1,
    marginTop: 20,
  },
  error: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 14,
  },
});
