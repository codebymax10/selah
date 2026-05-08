import React from 'react';
import { View, Text, Pressable, StyleSheet, useColorScheme, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  interpolate,
  SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Colors } from '@/constants/Colors';

const LiquidGlassView =
  Platform.OS === 'ios'
    ? require('@/modules/liquid-glass').default
    : null;

const PILL_WIDTH = 220;
const TAB_WIDTH = PILL_WIDTH / 2;
const PILL_HEIGHT = 64;
const TIMING = { duration: 180, easing: Easing.out(Easing.cubic) };

type AppColors = typeof Colors['light'];

function getIconName(routeName: string, focused: boolean): keyof typeof Ionicons.glyphMap {
  switch (routeName) {
    case 'index': return focused ? 'home' : 'home-outline';
    case 'bible':  return focused ? 'book' : 'book-outline';
    default:       return 'ellipse-outline';
  }
}

function GlassBackground() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];

  if (Platform.OS === 'ios' && LiquidGlassView) {
    return (
      <LiquidGlassView
        glassStyle="regular"
        cornerRadius={999}
        style={StyleSheet.absoluteFill}
      />
    );
  }

  return (
    <>
      <BlurView
        intensity={60}
        tint={scheme === 'dark' ? 'dark' : 'light'}
        experimentalBlurMethod="dimezisBlurView"
        style={[StyleSheet.absoluteFill, { borderRadius: 999 }]}
      />
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBarBg, borderRadius: 999 }]}
      />
    </>
  );
}

function TabIcon({
  routeName,
  index,
  activeIndexValue,
  colors,
}: {
  routeName: string;
  index: number;
  activeIndexValue: SharedValue<number>;
  colors: AppColors;
}) {
  const filledOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndexValue.value, [index - 0.4, index, index + 0.4], [0, 1, 0], 'clamp'),
    position: 'absolute',
  }));
  const outlineOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndexValue.value, [index - 0.4, index, index + 0.4], [1, 0, 1], 'clamp'),
  }));

  return (
    <View style={styles.iconBox}>
      <Animated.View style={outlineOpacity}>
        <Ionicons name={getIconName(routeName, false)} size={22} color={colors.iconInactive} />
      </Animated.View>
      <Animated.View style={filledOpacity}>
        <Ionicons name={getIconName(routeName, true)} size={22} color={colors.iconActive} />
      </Animated.View>
    </View>
  );
}

function TabButton({
  route,
  index,
  activeIndexValue,
  onPress,
}: {
  route: { key: string; name: string };
  index: number;
  activeIndexValue: SharedValue<number>;
  onPress: () => void;
}) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme] as AppColors;

  const wrapperStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndexValue.value, [index - 0.5, index, index + 0.5], [0.55, 1, 0.55], 'clamp'),
    transform: [{ scale: interpolate(activeIndexValue.value, [index - 0.5, index, index + 0.5], [0.93, 1, 0.93], 'clamp') }],
  }));

  const labelStyle = useAnimatedStyle(() => {
    const focused = interpolate(activeIndexValue.value, [index - 0.4, index, index + 0.4], [0, 1, 0], 'clamp');
    return { color: focused > 0.5 ? colors.iconActive : colors.iconInactive };
  });

  return (
    <Pressable onPress={onPress} style={styles.tabButton}>
      <Animated.View style={[styles.iconWrapper, wrapperStyle]}>
        <TabIcon routeName={route.name} index={index} activeIndexValue={activeIndexValue} colors={colors} />
        <Animated.Text style={[styles.label, labelStyle]}>
          {route.name === 'index' ? 'Home' : 'Bible'}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

export default function LiquidGlassTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const activeIndex = useSharedValue(state.index);

  React.useEffect(() => {
    activeIndex.value = withTiming(state.index, TIMING);
  }, [state.index]);

  return (
    <View style={[styles.outerContainer, { bottom: insets.bottom + 20 }]} pointerEvents="box-none">
      <View style={[styles.pill, { borderColor: colors.tabBarBorder }]}>
        <GlassBackground />
        {state.routes.map((route, index) => (
          <TabButton
            key={route.key}
            route={route}
            index={index}
            activeIndexValue={activeIndex}
            onPress={() => {
              if (state.index !== index) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate(route.name);
              }
            }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    borderWidth: 1,
  },
  tabButton: {
    width: TAB_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapper: {
    alignItems: 'center',
    gap: 3,
  },
  iconBox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
});
