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
import WrapText from '@/components/WrapText';

// The hero is the screen's one elevated focal object. In light mode it's an
// illuminated ivory plate — the same warm parchment family as the cards, but
// opaque and lifted on a soft warm shadow with a terracotta bloom behind it, so
// it stays the hero without going dark. Framed in a fine terracotta hairline,
// carrying the journey in espresso Newsreader, with a solid terracotta action
// band fused at its base. It sits a clear step above the translucent prayer card.
const palette = {
  light: {
    // A warm, illuminated surface — light catches the top and the cream deepens
    // into a soft amber at the foot, so the plate has real dimension instead of
    // sitting flat against the parchment.
    plate: ['#FFFEFB', '#FBEFDC', '#F2DEBF'] as [string, string, string],
    topEdge: 'rgba(255, 255, 255, 0.92)',
    glow: '#C4733C',
    glowOpacity: 0.34,
    gilt: '#A85A28',
    giltFrame: 'rgba(168, 90, 40, 0.26)',
    track: 'rgba(58, 39, 22, 0.12)',
    ink: '#2C1E13',
    ink2: '#5A4B3B',
    ink3: '#9C8870', // muted warm brown
    accent: '#B5622E',
    accentGrad: ['#D08049', '#B5622E', '#9C4F1E'] as [string, string, string],
    accentTopEdge: 'rgba(255, 226, 196, 0.55)',
    accentPressed: '#A4551F',
    onAccent: '#FFF6EC',
    shadow: '#4A3017',
    shadowOpacity: 0.30,
    shadowRadius: 30,
  },
  dark: {
    plate: ['#3B2817', '#2E1D0F', '#241608'] as [string, string, string],
    topEdge: 'rgba(247, 238, 223, 0.10)',
    glow: '#D89A5A',
    glowOpacity: 0.06,
    gilt: '#C8955F',
    giltFrame: 'rgba(217, 169, 113, 0.26)',
    track: 'rgba(247, 238, 223, 0.14)',
    ink: '#F7EEDF',
    ink2: '#DDCBB3',
    ink3: '#A98F71',
    accent: '#CE7B45',
    accentGrad: ['#D98C52', '#CE7B45', '#B96834'] as [string, string, string],
    accentTopEdge: 'rgba(255, 226, 196, 0.30)',
    accentPressed: '#B96834',
    onAccent: '#23170C',
    shadow: '#000000',
    shadowOpacity: 0.26,
    shadowRadius: 26,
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
        style={[styles.glow, { backgroundColor: p.glow, shadowColor: p.glow, opacity: p.glowOpacity }]}
        pointerEvents="none"
      />

      <View
        style={[
          styles.plateShadow,
          { shadowColor: p.shadow, shadowOpacity: p.shadowOpacity, shadowRadius: p.shadowRadius },
        ]}
      >
        <LinearGradient colors={p.plate} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.plate}>
          {/* Light catching the top lip of the plate. */}
          <View style={[styles.topEdge, { backgroundColor: p.topEdge }]} pointerEvents="none" />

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

          {error && <WrapText text={error} style={[styles.error, { color: p.gilt }]} />}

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
      <WrapText text={journey.title} style={[styles.title, { color: p.ink }]} maxLines={3} />

      <View style={styles.dayRow}>
        <Text style={[styles.dayKicker, { color: p.ink3 }]}>
          DAY {idx + 1} OF {total}
        </Text>
        <Text style={[styles.dayRef, { color: p.ink3 }]}>{dayReference(day)}</Text>
      </View>
      <WrapText text={day.theme} style={[styles.dayTheme, { color: p.ink2 }]} maxLines={2} />

      {/* Progress track */}
      <View style={[styles.track, { backgroundColor: p.track }]}>
        <View style={[styles.trackFill, { backgroundColor: p.gilt, width: `${Math.max(progress * 100, 3)}%` }]} />
      </View>

      <ActionBand
        p={p}
        label={dayLabel}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onContinue(idx); }}
      />
    </>
  );
}

// The one solid action — a polished terracotta band with a lit top lip and its
// own warm shadow, so it reads as a raised, tappable object, not a flat fill.
function ActionBand({
  p,
  label,
  onPress,
  style,
}: {
  p: Pal;
  label: string;
  onPress: () => void;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.actionShadow, { shadowColor: p.accentPressed }, style, pressed && styles.actionPressed]}
    >
      <LinearGradient
        colors={p.accentGrad}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.action}
      >
        <View style={[styles.actionTopEdge, { backgroundColor: p.accentTopEdge }]} pointerEvents="none" />
        <Text style={[styles.actionText, { color: p.onAccent }]}>{label}</Text>
        <Text style={[styles.actionArrow, { color: p.onAccent }]}>→</Text>
      </LinearGradient>
    </Pressable>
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
      <WrapText text={title} style={[styles.title, { color: p.ink }]} />
      <WrapText text={body} style={[styles.invite, { color: p.ink2 }]} />
      <ActionBand p={p} label={cta} onPress={onPress} style={{ marginTop: 18 }} />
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
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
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
  actionShadow: {
    borderRadius: 26,
    marginTop: 20,
    shadowOpacity: 0.34,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 6,
  },
  actionPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
  },
  actionTopEdge: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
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
