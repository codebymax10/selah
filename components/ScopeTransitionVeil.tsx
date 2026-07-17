import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import SelahLoadingScreen from './SelahLoadingScreen';

// The animated form of the loading surface: a cream SelahLoadingScreen that
// covers the moment LocalDataScopeGate swaps the active data namespace (sign-in,
// sign-out, guest→account) and — for a real account — awaits a full remote sync.
// During that gap the whole tree renders null and the bare white window shows
// through. The veil holds opaque cream over it, then cross-fades away to reveal
// the destination (Home) already mounted beneath.
//
// When mounted for an active account transition it starts fully opaque, so the
// only motion the reader sees is the gentle lift away. On cold launch this
// component is mounted only after the first scope is ready and starts hidden;
// the native "S" splash remains the sole startup surface.
export default function ScopeTransitionVeil({ visible }: { visible: boolean }) {
  const opacity = useSharedValue(visible ? 1 : 0);
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      // Cover quickly (e.g. on sign-out) — already opaque at first mount.
      opacity.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) });
      setMounted(true);
    } else {
      // Let the destination settle a beat, then lift the veil to reveal it.
      opacity.value = withDelay(
        90,
        withTiming(0, { duration: 480, easing: Easing.inOut(Easing.cubic) }, finished => {
          if (finished) runOnJS(setMounted)(false);
        }),
      );
    }
  }, [visible, opacity]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!mounted) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFillObject, veilStyle]}
    >
      <SelahLoadingScreen />
    </Animated.View>
  );
}
