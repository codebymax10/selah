import { useCallback } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

// Terracotta family, light-locked (matches the home/journey palette).
const C = {
  fill: '#C56A30',
  track: 'rgba(168, 102, 42, 0.10)',
  border: 'rgba(168, 102, 42, 0.32)',
  ink: '#A8662A',
  onFill: '#FFF7EE',
} as const;

const HOLD_MS = 1100;

type Props = {
  label: string;
  onComplete: () => void;
  disabled?: boolean;
};

// Press-and-hold to commit: a terracotta bar fills left-to-right over ~1.1s.
// Releasing early cancels and rewinds. Completion fires a success haptic +
// onComplete. The label brightens to the on-fill color as the bar passes under.
export default function HoldToBegin({ label, onComplete, disabled }: Props) {
  const progress = useSharedValue(0);

  const fire = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  }, [onComplete]);

  const start = () => {
    if (disabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    progress.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, finished => {
      if (finished) {
        runOnJS(fire)();
        progress.value = withTiming(0, { duration: 260 });
      }
    });
  };

  const end = () => {
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
  };

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  // The label brightens to the on-fill color as the terracotta bar passes under it.
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 0.45, 1], [C.ink, C.ink, C.onFill]),
  }));

  return (
    <Pressable
      onPressIn={start}
      onPressOut={end}
      disabled={disabled}
      style={[styles.wrap, { borderColor: C.border, backgroundColor: C.track }, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: C.fill }, fillStyle]} pointerEvents="none" />
      <Animated.Text style={[styles.label, labelStyle]}>{label}</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 56,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.45 },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.85,
  },
  label: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15.5,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
});
