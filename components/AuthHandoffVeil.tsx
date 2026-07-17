import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import SelahLoadingScreen from '@/components/SelahLoadingScreen';

/**
 * Keeps the standard Selah loading surface continuously above OAuth return,
 * account hydration, route replacement, and Home's stable first paint.
 */
export default function AuthHandoffVeil({ visible }: { visible: boolean }) {
  const [mounted, setMounted] = useState(visible);
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      opacity.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      });
      return;
    }

    opacity.value = withDelay(
      90,
      withTiming(
        0,
        {
          duration: 480,
          easing: Easing.inOut(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        },
        finished => {
          if (finished) runOnJS(setMounted)(false);
        },
      ),
    );
  }, [visible, opacity]);

  const veilStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!visible && !mounted) return null;

  return (
    <Animated.View
      accessibilityViewIsModal={visible}
      accessibilityLabel="Selah is loading"
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFillObject, styles.root, veilStyle]}
    >
      <SelahLoadingScreen />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 1000 },
});
