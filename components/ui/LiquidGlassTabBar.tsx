import React from 'react';
import { View, Pressable, StyleSheet, useColorScheme } from 'react-native';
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

const TIMING = { duration: 180, easing: Easing.out(Easing.cubic) };
const PILL_WIDTH = 360;
const PILL_HEIGHT = 64;

type AppColors = typeof Colors['light'];

function getTabLabel(routeName: string): string {
  switch (routeName) {
    case 'index':   return 'Home';
    case 'bible':   return 'Bible';
    case 'ask':     return 'Ask';
    case 'study':   return 'Library';
    case 'account': return 'Account';
    default:        return routeName;
  }
}

function getIconName(routeName: string, focused: boolean): keyof typeof Ionicons.glyphMap {
  switch (routeName) {
    case 'index':   return focused ? 'home' : 'home-outline';
    case 'bible':   return focused ? 'book' : 'book-outline';
    case 'ask':     return focused ? 'help-circle' : 'help-circle-outline';
    case 'study':   return focused ? 'albums' : 'albums-outline';
    case 'account': return focused ? 'person-circle' : 'person-circle-outline';
    default:        return 'ellipse-outline';
  }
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
        <Ionicons name={getIconName(routeName, true)} size={24} color={colors.iconActive} />
      </Animated.View>
    </View>
  );
}

function TabItem({
  route,
  index,
  activeIndexValue,
  colors,
  onPress,
  tabWidth,
}: {
  route: { key: string; name: string };
  index: number;
  activeIndexValue: SharedValue<number>;
  colors: AppColors;
  onPress: () => void;
  tabWidth: number;
}) {
  const wrapperStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndexValue.value, [index - 0.5, index, index + 0.5], [0.55, 1, 0.55], 'clamp'),
    transform: [{ scale: interpolate(activeIndexValue.value, [index - 0.5, index, index + 0.5], [0.93, 1, 0.93], 'clamp') }],
  }));
  const labelColor = useAnimatedStyle(() => {
    const focused = interpolate(activeIndexValue.value, [index - 0.4, index, index + 0.4], [0, 1, 0], 'clamp');
    return { color: focused > 0.5 ? colors.iconActive : colors.iconInactive };
  });

  return (
    <Pressable onPress={onPress} style={[styles.tabButton, { width: tabWidth }]}>
      <Animated.View style={[styles.iconWrapper, wrapperStyle]}>
        <TabIcon routeName={route.name} index={index} activeIndexValue={activeIndexValue} colors={colors} />
        <Animated.Text style={[styles.label, labelColor]}>
          {getTabLabel(route.name)}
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
  // 'account' is reachable via the Home header avatar, not the tab bar. It is
  // the last registered route, so its original index never collides with the
  // visible tabs (0–3) and state.index stays valid for the highlight.
  const visibleRoutes = state.routes.filter(route => route.name !== 'account');
  const tabWidth = PILL_WIDTH / Math.max(visibleRoutes.length, 1);

  React.useEffect(() => {
    activeIndex.value = withTiming(state.index, TIMING);
  }, [activeIndex, state.index]);

  return (
    <View style={[styles.outerContainer, { bottom: insets.bottom + 20 }]} pointerEvents="box-none">
      <View style={[styles.pill, { borderColor: colors.tabBarBorder }]}>
        <BlurView
          intensity={60}
          tint={scheme === 'dark' ? 'dark' : 'light'}
          experimentalBlurMethod="dimezisBlurView"
          style={[StyleSheet.absoluteFill, { borderRadius: 999 }]}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBarBg, borderRadius: 999 }]} />
        {visibleRoutes.map((route, index) => (
          <TabItem
            key={route.key}
            route={route}
            index={index}
            activeIndexValue={activeIndex}
            colors={colors as AppColors}
            tabWidth={tabWidth}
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
