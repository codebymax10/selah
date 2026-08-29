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
import { useFrozenScheme } from '@/lib/useFrozenScheme';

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
  const scheme = useFrozenScheme(visible);
  const opacity = useSharedValue(visible ? 1 : 0);
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      opacity.value = 1;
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

  // `visible || mounted` renders the cover on the very first transition frame.
  // Previously `setMounted(true)` happened in an effect, leaving one bare frame
  // after descendants had already unmounted. While visible, force full opacity;
  // the shared value only drives the deliberate reveal after readiness.
  const veilStyle = useAnimatedStyle(() => ({
    opacity: visible ? 1 : opacity.value,
  }));

  if (!visible && !mounted) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFillObject, veilStyle]}
    >
      <SelahLoadingScreen scheme={scheme} />
    </Animated.View>
  );
}
