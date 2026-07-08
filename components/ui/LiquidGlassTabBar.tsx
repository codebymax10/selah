import React from 'react';
import { View, Pressable, StyleSheet, useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Colors } from '@/constants/Colors';

// Slight overshoot so the lamplight lands with life, not a linear slide.
const SPRING = { damping: 12, stiffness: 250, mass: 0.5 };
const PILL_HEIGHT = 64;
const PILL_PAD = 6; // inset so the glow never touches the pill edge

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
        <Ionicons name={getIconName(routeName, true)} size={22} color={colors.iconActive} />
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
}: {
  route: { key: string; name: string };
  index: number;
  activeIndexValue: SharedValue<number>;
  colors: AppColors;
  onPress: () => void;
}) {
  const pressed = useSharedValue(0);

  const wrapperStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndexValue.value, [index - 0.5, index, index + 0.5], [0.6, 1, 0.6], 'clamp'),
    transform: [
      { scale: interpolate(activeIndexValue.value, [index - 0.5, index, index + 0.5], [0.94, 1, 0.94], 'clamp') * (1 - pressed.value * 0.08) },
      { translateY: pressed.value * 1.5 },
    ],
  }));
  const labelColor = useAnimatedStyle(() => {
    const focused = interpolate(activeIndexValue.value, [index - 0.4, index, index + 0.4], [0, 1, 0], 'clamp');
    return { color: focused > 0.5 ? colors.iconActive : colors.iconInactive };
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => { pressed.value = withSpring(1, SPRING); }}
      onPressOut={() => { pressed.value = withSpring(0, SPRING); }}
      style={styles.tabButton}
    >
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
  const [innerWidth, setInnerWidth] = React.useState(0);
  // 'account' is reachable via the Home header avatar, not the tab bar. It is
  // the last registered route, so its original index never collides with the
  // visible tabs (0–3) and state.index stays valid for the highlight. While on
  // it, the lamplight slides past the pill's edge and is clipped — no tab lit.
  const visibleRoutes = state.routes.filter(route => route.name !== 'account');
  const tabWidth = innerWidth / Math.max(visibleRoutes.length, 1);

  React.useEffect(() => {
    activeIndex.value = withSpring(state.index, SPRING);
  }, [activeIndex, state.index]);

  const lampStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: activeIndex.value * tabWidth }],
  }), [tabWidth]);

  return (
    <View style={[styles.outerContainer, { bottom: insets.bottom + 16 }]} pointerEvents="box-none">
      <View
        style={[styles.pill, { backgroundColor: colors.tabBarSurface, borderColor: colors.tabBarBorder }]}
        onLayout={e => setInnerWidth(e.nativeEvent.layout.width - PILL_PAD * 2 - 2)}
      >
        {tabWidth > 0 && (
          <Animated.View style={[styles.lamp, { width: tabWidth }, lampStyle]} pointerEvents="none">
            <View style={[styles.lampHalo, { backgroundColor: colors.indicator }]} />
            <View style={[styles.lampCore, { backgroundColor: colors.accentSubtle }]} />
          </Animated.View>
        )}
        {visibleRoutes.map((route, index) => (
          <TabItem
            key={route.key}
            route={route}
            index={index}
            activeIndexValue={activeIndex}
            colors={colors as AppColors}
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
    paddingHorizontal: 24,
  },
  pill: {
    flexDirection: 'row',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 380,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    paddingHorizontal: PILL_PAD,
    overflow: 'hidden',
    alignItems: 'center',
    borderWidth: 1,
    // Warm-tinted elevation so the float reads as glow, not a dead gray drop.
    elevation: 18,
    shadowColor: '#4A2E14',
  },
  lamp: {
    position: 'absolute',
    left: PILL_PAD,
    top: 0,
    bottom: 0,
  },
  // Two stacked tints fake a radial falloff — light pooling under the tab.
  lampHalo: {
    position: 'absolute',
    left: 2,
    right: 2,
    top: 5,
    bottom: 5,
    borderRadius: (PILL_HEIGHT - 10) / 2,
  },
  lampCore: {
    position: 'absolute',
    left: 7,
    right: 7,
    top: 9,
    bottom: 9,
    borderRadius: (PILL_HEIGHT - 18) / 2,
  },
  tabButton: {
    flex: 1,
    height: '100%',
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
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
