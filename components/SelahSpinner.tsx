import React, { useCallback, useEffect, useRef } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  type AnimatedStyle,
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type SelahSpinnerProps = {
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
  /**
   * Fill mode: instead of an endlessly spinning arc, the arc grows around the
   * circle — quick at first, then slowing, never quite closing. Flip `done` to
   * sweep the remaining gap shut and fade out (then `onDone` fires). Keep the
   * component mounted until `onDone` so the closing sweep is visible.
   */
  fill?: boolean;
  done?: boolean;
  onDone?: () => void;
};

export default function SelahSpinner({
  size = 32,
  strokeWidth,
  color,
  trackColor,
  style,
  fill = false,
  done = false,
  onDone,
}: SelahSpinnerProps) {
  const stroke = strokeWidth ?? Math.max(2, Math.round(size / 15));
  const spin = useSharedValue(0);
  const theta = useSharedValue(0);
  const enter = useSharedValue(0);

  // Callers pass inline arrows; keep the closing sweep keyed to `done` alone so
  // a parent re-render mid-sweep can't restart it.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const fireDone = useCallback(() => {
    onDoneRef.current?.();
  }, []);

  useEffect(() => {
    if (fill) {
      // Pseudo-progress: no way to know how long the work takes, so ease
      // toward (but never reach) full until `done` closes the circle.
      theta.value = withSequence(
        withTiming(80, { duration: 700, easing: Easing.out(Easing.quad) }),
        withTiming(285, { duration: 9000, easing: Easing.out(Easing.cubic) }),
        withTiming(342, { duration: 30000, easing: Easing.linear }),
      );
    } else {
      spin.value = withRepeat(
        withTiming(1, { duration: 1000, easing: Easing.linear }),
        -1,
      );
    }
    enter.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) });
    return () => {
      cancelAnimation(spin);
      cancelAnimation(theta);
      cancelAnimation(enter);
    };
  }, [fill, spin, theta, enter]);

  useEffect(() => {
    if (!fill || !done) return;
    cancelAnimation(theta);
    theta.value = withTiming(
      360,
      { duration: 340, easing: Easing.inOut(Easing.quad) },
      finished => {
        'worklet';
        if (!finished) return;
        enter.value = withTiming(0, { duration: 200 }, faded => {
          'worklet';
          if (faded) runOnJS(fireDone)();
        });
      },
    );
  }, [fill, done, theta, enter, fireDone]);

  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ scale: 0.9 + enter.value * 0.1 }],
  }));

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  // Fill mode draws the arc as two half-rings, each clipped to one side of the
  // circle and rotated: right half covers 0–180°, left half 180–360°.
  const rightHalfStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.min(theta.value, 180)}deg` }],
  }));

  const leftHalfStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.max(theta.value, 180)}deg` }],
  }));

  const ring: ViewStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: stroke,
  };

  const track = (
    <View
      style={[
        ring,
        StyleSheet.absoluteFillObject,
        trackColor
          ? { borderColor: trackColor }
          : { borderColor: color, opacity: 0.16 },
      ]}
    />
  );

  if (!fill) {
    return (
      <Animated.View style={[{ width: size, height: size }, enterStyle, style]}>
        {track}
        <Animated.View
          style={[ring, { borderColor: 'transparent', borderTopColor: color }, spinStyle]}
        />
      </Animated.View>
    );
  }

  const halfRing = (rotStyle: AnimatedStyle<ViewStyle>, offset: number) => (
    <Animated.View
      style={[{ position: 'absolute', left: offset, width: size, height: size }, rotStyle]}
    >
      <View style={{ position: 'absolute', left: 0, width: size / 2, height: size, overflow: 'hidden' }}>
        <View style={[ring, { borderColor: color }]} />
      </View>
    </Animated.View>
  );

  return (
    <Animated.View style={[{ width: size, height: size }, enterStyle, style]}>
      {track}
      <View style={{ position: 'absolute', left: size / 2, width: size / 2, height: size, overflow: 'hidden' }}>
        {halfRing(rightHalfStyle, -size / 2)}
      </View>
      <View style={{ position: 'absolute', left: 0, width: size / 2, height: size, overflow: 'hidden' }}>
        {halfRing(leftHalfStyle, 0)}
      </View>
    </Animated.View>
  );
}
