import { useEffect } from 'react';
import { Platform, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import SelahLoadingScreen from '@/components/SelahLoadingScreen';
import { useFrozenScheme } from '@/lib/useFrozenScheme';

/**
 * Keeps the standard Selah loading surface continuously above OAuth return,
 * account hydration, route replacement, and Home's stable first paint.
 */
export default function AuthHandoffVeil({ visible }: { visible: boolean }) {
  const scheme = useFrozenScheme(visible);
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (visible) {
      // Android's OAuth callback is itself the same loading surface. Make the
      // persistent copy opaque immediately so popping the transient callback
      // route cannot expose the sign-in page for a frame. The deliberate motion
      // is the fade OUT into Home below.
      opacity.value = Platform.OS === 'android'
        ? 1
        : withTiming(1, {
            duration: 240,
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          });
      return;
    }

    opacity.value = withDelay(
      Platform.OS === 'android' ? 180 : 90,
      withTiming(
        0,
        {
          duration: Platform.OS === 'android' ? 420 : 480,
          easing: Easing.inOut(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        },
      ),
    );
  }, [visible, opacity]);

  const veilStyle = useAnimatedStyle(() => ({
    // Effects run after the first committed frame. Force Android's visible
    // state here too so that first frame can never inherit the old zero value.
    opacity: Platform.OS === 'android' && visible ? 1 : opacity.value,
  }));

  return (
    <Animated.View
      accessibilityViewIsModal={visible}
      accessibilityLabel="Selah is loading"
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFillObject, styles.root, veilStyle]}
    >
      <SelahLoadingScreen scheme={scheme} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 1000 },
});
