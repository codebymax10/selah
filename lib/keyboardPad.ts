import { useEffect } from 'react';
import { Keyboard, Platform } from 'react-native';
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
// leaves bottom inputs hidden behind it. Each screen pads itself instead, via
// one of two variants:
//
// useScreenKeyboardPad — plain screens (no RN Modal). useAnimatedKeyboard
// tracks the keyboard frame-by-frame, so the pad glides up in sync with it,
// like iOS. (Same approach as onboarding.tsx.)
//
// useModalKeyboardPad — inside an RN Modal the IME insets go to the Modal's
// own window, so useAnimatedKeyboard never reports a height. Fall back to
// keyboardDidShow/Hide easing the pad in (~180ms) after the keyboard lands.
// (Same approach as ExplanationSheet.)
//
// Both are no-ops on iOS (pad stays 0). Apply `padStyle` to an Animated.View
// wrapping the scrollable content; pair with usePinScrollToEnd when the
// focused input is the last thing in that content.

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

// Pins the scroll to the end for each frame the pad grows, so the input (the
// last thing in the content) rides up with the keyboard instead of being
// buried under the new padding. `enabled` gates it for screens where the
// keyboard can also open for an input that is NOT at the end.
export function usePinScrollToEnd(
  keyboardHeight: SharedValue<number>,
  scrollRef: AnimatedRef<Animated.ScrollView>,
  enabled?: SharedValue<boolean>
) {
  useAnimatedReaction(
    () => keyboardHeight.value,
    (h, prev) => {
      if (h > (prev ?? 0) && (enabled === undefined || enabled.value)) {
        scrollTo(scrollRef, 0, 100000, false);
      }
    }
  );
}
