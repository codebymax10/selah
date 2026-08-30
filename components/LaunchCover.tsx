import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import SelahLaunchScreen from '@/components/SelahLaunchScreen';
import { isLaunchCoverReleased, subscribeLaunchCover } from '@/lib/launchCover';
import { getLaunchScheme, whenAppearanceReady } from '@/lib/useAppearance';

// The cold-launch cover: the app's own copy of the "S" splash, held above the
// whole tree from the first React frame until the route gate says the first
// real screen has painted (lib/launchCover.ts), then faded out.
//
// Why it exists: the OS splash can only wear the PHONE's theme, while the app
// runs light before the tabs (lib/useAppearance.ts). Holding the OS splash for
// the entire cold start — fonts, auth, storage, gate — meant a dark-phone
// reader stared at a black "S" for a second or more before it snapped to cream.
// Instead the OS splash is released the moment this cover has painted (one
// short cross-fade at most, like YouVersion), and this cover does the waiting
// in the app's own colour. On a light phone the two are pixel-identical and the
// hand-off is invisible.
export default function LaunchCover() {
  const [mounted, setMounted] = useState(true);
  const [released, setReleased] = useState(isLaunchCoverReleased);
  // The theme the cover commits to once the stored preference has been read.
  // Frozen from then on: if the route gate later decides differently (a
  // stored Dark choice but the session has expired, so sign-in — always light —
  // is next; or a pre-flag install whose 'system' reader lands in the tabs on a
  // dark phone), the cover keeps its colour and the 300ms fade-out becomes a
  // cross-fade into the first screen, instead of the cover snapping to the new
  // theme while it is still fully opaque.
  const [scheme, setScheme] = useState<'light' | 'dark' | null>(null);
  const opacity = useSharedValue(1);

  // Uncover once the cover has painted in the RIGHT theme: wait for the stored
  // appearance preference (one storage read, already in flight — capped so a
  // hung read can't hold the OS splash), then two frames: one for the commit,
  // one for the paint. Without the wait a "Match system" reader on a dark
  // phone would see the cover paint cream and flip dark a few frames later.
  // The theme comes from getLaunchScheme(), NOT Appearance.getColorScheme():
  // on iOS the latter still reports the pre-lift 'light' for a frame or two
  // after the lock lifts (lib/launchScheme.ts), which froze the cover cream
  // between a dark OS splash and a dark Home.
  useEffect(() => {
    let cancelled = false;
    let first: number | undefined;
    let second: number | undefined;
    const timeout = new Promise<void>(resolve => setTimeout(resolve, 1000));
    Promise.race([whenAppearanceReady(), timeout]).then(() => {
      if (cancelled) return;
      setScheme(getLaunchScheme());
      first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => {
          if (cancelled) return;
          SplashScreen.hideAsync().catch(() => {});
        });
      });
    });
    return () => {
      cancelled = true;
      if (first !== undefined) cancelAnimationFrame(first);
      if (second !== undefined) cancelAnimationFrame(second);
    };
  }, []);

  useEffect(() => {
    let done = false;
    const fadeOut = () => {
      if (done) return;
      done = true;
      setReleased(true);
      opacity.value = withTiming(
        0,
        { duration: 300, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System },
        finished => {
          if (finished) runOnJS(setMounted)(false);
        },
      );
    };
    if (isLaunchCoverReleased()) {
      fadeOut();
      return;
    }
    const unsubscribe = subscribeLaunchCover(fadeOut);
    // Safety net: a stuck cover would make the app untouchable. Nothing on a
    // cold start legitimately takes this long; if the release never comes,
    // uncover whatever is there rather than hold the reader hostage.
    const fallback = setTimeout(fadeOut, 12_000);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!mounted) return null;
  return (
    <Animated.View
      accessibilityLabel="Selah is loading"
      // Swallow touches while held (the OS splash used to); let them through
      // as soon as the fade begins so the first screen is usable immediately.
      pointerEvents={released ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFillObject, styles.root, style]}
    >
      <SelahLaunchScreen scheme={scheme ?? undefined} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Above AuthHandoffVeil (1000): at cold launch the cover is the top surface.
  root: { zIndex: 1001, elevation: 1001 },
});
