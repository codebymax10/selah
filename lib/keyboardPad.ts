import { useEffect } from 'react';
import { Keyboard, Platform, type LayoutChangeEvent } from 'react-native';
import type Animated from 'react-native-reanimated';
import {
  Easing,
  scrollTo,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';

const IS_ANDROID = Platform.OS === 'android';

// Android edge-to-edge never resizes the window for the keyboard (adjustResize
// is a no-op), so KeyboardAvoidingView — iOS-only everywhere in this app —
// leaves bottom inputs hidden behind it. Each screen clears the keyboard
// itself, via one of two mechanisms:
//
// LIFT (use for anything that visibly moves with the keyboard) — a translateY
// transform on the content, capped by the empty slack below it. Transforms
// stay on the compositor; animating paddingBottom instead re-runs Yoga over
// the whole tree (every WrapText word) each frame and visibly stutters.
// Structure at the call site:
//   <View style={{flex: 1, overflow: 'hidden'}}>          static clip
//     <Animated.View style={[{flex: 1}, liftStyle]}>       the lift
//       <ScrollView onLayout={onViewportLayout}
//                   onContentSizeChange={onContentSizeChange} …>
// The clip keeps risen content from painting over whatever sits above the
// viewport (headers, progress bars). The lift is `keyboard − slack`, so short
// content stops with its end just above the keyboard instead of stranding the
// input mid-screen; unmeasured content falls back to the full keyboard height
// (bottom-sheet semantics). For content that is NOT top-anchored (flexGrow +
// centered containers report a full-height content size), wrap the real
// children in a plain View and hand it onAnchorLayout instead. Slack changes
// while the keyboard is up (a field mounting/unmounting mid-animation) are
// eased so the lift never snaps.
//
// PAD (keep only where nothing visibly moves) — animated paddingBottom that
// merely extends the scrollable range so content behind the keyboard can be
// reached. Top-anchored content doesn't move when bottom padding grows, so
// the per-frame relayout cost has no visible stutter there.

// `gap` reserves that many dp of the measured slack, so lifted content stops
// `gap` above the keyboard instead of flush against it — needed on screens
// whose footer also rides the keyboard (onboarding's Continue), where "flush
// against the keyboard" means flush against the footer.
function useKeyboardLiftStyle(keyboardHeight: SharedValue<number>, center: boolean, gap = 0) {
  const viewportH = useSharedValue(0);
  const contentBottom = useSharedValue(0);
  const anchorBottom = useSharedValue(0);
  const smoothSlack = useSharedValue(0);
  useAnimatedReaction(
    () => {
      const bottom = anchorBottom.value > 0 ? anchorBottom.value : contentBottom.value;
      if (viewportH.value <= 0 || bottom <= 0) return 0;
      return Math.max(0, viewportH.value - bottom);
    },
    (slack, prev) => {
      if (slack === prev) return;
      if (prev !== null && keyboardHeight.value > 0) {
        smoothSlack.value = withTiming(slack, {
          duration: 160,
          easing: Easing.out(Easing.cubic),
        });
      } else {
        smoothSlack.value = slack;
      }
    }
  );
  const liftStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: !IS_ANDROID
          ? 0
          : center
            ? -keyboardHeight.value / 2
            : -Math.max(0, keyboardHeight.value - Math.max(0, smoothSlack.value - gap)),
      },
    ],
  }));
  const onViewportLayout = (e: LayoutChangeEvent) => {
    viewportH.value = e.nativeEvent.layout.height;
  };
  const onContentSizeChange = (_w: number, h: number) => {
    contentBottom.value = h;
  };
  const onAnchorLayout = (e: LayoutChangeEvent) => {
    anchorBottom.value = e.nativeEvent.layout.y + e.nativeEvent.layout.height;
  };
  return { liftStyle, onViewportLayout, onContentSizeChange, onAnchorLayout };
}

// Plain screens (no RN Modal): useAnimatedKeyboard tracks the keyboard
// frame-by-frame, so the lift glides up in sync with it, like iOS.
export function useScreenKeyboardLift(gap = 0) {
  const keyboard = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });
  return { keyboardHeight: keyboard.height, ...useKeyboardLiftStyle(keyboard.height, false, gap) };
}

// Inside an RN Modal the IME insets go to the Modal's own window, so
// useAnimatedKeyboard never reports a height. Fall back to keyboardDidShow/
// Hide easing the lift in (~180ms) after the keyboard lands.
// anchor 'center' is for centered dialogs: bottom padding used to re-center
// them by half the keyboard, so the equivalent lift is keyboard/2.
export function useModalKeyboardLift(anchor: 'end' | 'center' = 'end') {
  const keyboardHeight = useSharedValue(0);
  useEffect(() => {
    if (!IS_ANDROID) return;
    const show = Keyboard.addListener('keyboardDidShow', e => {
      keyboardHeight.value = withTiming(e.endCoordinates.height, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardHeight.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.cubic) });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [keyboardHeight]);
  return { keyboardHeight, ...useKeyboardLiftStyle(keyboardHeight, anchor === 'center') };
}

// PAD variants — see the header comment; only for spots where nothing visibly
// moves (top-anchored content that just needs scroll room under the keyboard):
// the journey custom composer, the journey day screen, and Library's
// edit-reflection modal.
export function useScreenKeyboardPad() {
  const keyboard = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });
  const padStyle = useAnimatedStyle(() => ({
    paddingBottom: IS_ANDROID ? keyboard.height.value : 0,
  }));
  return { padStyle, keyboardHeight: keyboard.height };
}

export function useModalKeyboardPad() {
  const keyboardHeight = useSharedValue(0);
  useEffect(() => {
    if (!IS_ANDROID) return;
    const show = Keyboard.addListener('keyboardDidShow', e => {
      keyboardHeight.value = withTiming(e.endCoordinates.height, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardHeight.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.cubic) });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [keyboardHeight]);
  const padStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeight.value,
  }));
  return { padStyle, keyboardHeight };
}

// Pins the scroll to the end once, as the keyboard starts to rise, so the
// input (the last thing in the content) sits at the end of the viewport
// before the lift carries it up. Lifts never resize anything, so one pin is
// enough. `enabled` gates it for screens where the keyboard can also open for
// an input that is NOT at the end. Android-only like the lifts — on iOS the
// screen-level keyboardHeight still rises (useAnimatedKeyboard is not gated)
// while KeyboardAvoidingView already handles the keyboard.
export function usePinScrollToEnd(
  keyboardHeight: SharedValue<number>,
  scrollRef: AnimatedRef<Animated.ScrollView>,
  enabled?: SharedValue<boolean>
) {
  useAnimatedReaction(
    () => keyboardHeight.value,
    (h, prev) => {
      if (!IS_ANDROID) return;
      if (h > 0 && (prev ?? 0) === 0 && (enabled === undefined || enabled.value)) {
        scrollTo(scrollRef, 0, 100000, false);
      }
    }
  );
}
