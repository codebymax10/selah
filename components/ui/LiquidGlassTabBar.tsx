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

const TIMING = { duration: 180, easing: Easing.out(Easing.cubic) };
// Pill layout constants (Android)
const PILL_WIDTH = 340;
const NUM_TABS = 4;
const TAB_WIDTH = PILL_WIDTH / NUM_TABS;
const PILL_HEIGHT = 64;

type AppColors = typeof Colors['light'];

function getTabLabel(routeName: string): string {
  switch (routeName) {
    case 'index':   return 'Home';
    case 'bible':   return 'Bible';
    case 'study':   return 'Study';
    case 'account': return 'Account';
    default:        return routeName;
  }
}

function getIconName(routeName: string, focused: boolean): keyof typeof Ionicons.glyphMap {
  switch (routeName) {
    case 'index':   return focused ? 'home' : 'home-outline';
    case 'bible':   return focused ? 'book' : 'book-outline';
    case 'study':   return focused ? 'pencil' : 'pencil-outline';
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

// ─── iOS: full-width system-style tab bar with real UIGlassEffect ─────────────

function IOSTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const activeIndex = useSharedValue(state.index);

  React.useEffect(() => {
    activeIndex.value = withTiming(state.index, TIMING);
  }, [state.index]);

  return (
    <View style={[styles.iosBar, { paddingBottom: insets.bottom }]}>
      {/* Real Apple Liquid Glass material via UIGlassEffect */}
      {LiquidGlassView ? (
        <LiquidGlassView
          glassStyle="regular"
          cornerRadius={0}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <BlurView
          intensity={80}
          tint={scheme === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      )}
      {/* Hairline separator at the top */}
      <View style={[styles.iosSeparator, { backgroundColor: colors.tabBarBorder }]} />

      {state.routes.map((route, index) => {
        const wrapperStyle = useAnimatedStyle(() => ({
          opacity: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0.55, 1, 0.55], 'clamp'),
          transform: [{ scale: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0.93, 1, 0.93], 'clamp') }],
        }));
        const labelColor = useAnimatedStyle(() => {
          const focused = interpolate(activeIndex.value, [index - 0.4, index, index + 0.4], [0, 1, 0], 'clamp');
          return { color: focused > 0.5 ? colors.iconActive : colors.iconInactive };
        });
        return (
          <Pressable
            key={route.key}
            style={styles.iosTab}
            onPress={() => {
              if (state.index !== index) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate(route.name);
              }
            }}
          >
            <Animated.View style={[styles.iosTabInner, wrapperStyle]}>
              <TabIcon routeName={route.name} index={index} activeIndexValue={activeIndex} colors={colors as AppColors} />
              <Animated.Text style={[styles.iosLabel, labelColor]}>{getTabLabel(route.name)}</Animated.Text>
            </Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Android: floating pill tab bar ──────────────────────────────────────────

function AndroidTabBar({ state, navigation }: BottomTabBarProps) {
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
        <BlurView
          intensity={60}
          tint={scheme === 'dark' ? 'dark' : 'light'}
          experimentalBlurMethod="dimezisBlurView"
          style={[StyleSheet.absoluteFill, { borderRadius: 999 }]}
        />
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBarBg, borderRadius: 999 }]}
        />
        {state.routes.map((route, index) => {
          const wrapperStyle = useAnimatedStyle(() => ({
            opacity: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0.55, 1, 0.55], 'clamp'),
            transform: [{ scale: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0.93, 1, 0.93], 'clamp') }],
          }));
          const labelColor = useAnimatedStyle(() => {
            const focused = interpolate(activeIndex.value, [index - 0.4, index, index + 0.4], [0, 1, 0], 'clamp');
            return { color: focused > 0.5 ? colors.iconActive : colors.iconInactive };
          });

          return (
            <Pressable
              key={route.key}
              onPress={() => {
                if (state.index !== index) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  navigation.navigate(route.name);
                }
              }}
              style={styles.tabButton}
            >
              <Animated.View style={[styles.iconWrapper, wrapperStyle]}>
                <TabIcon routeName={route.name} index={index} activeIndexValue={activeIndex} colors={colors as AppColors} />
                <Animated.Text style={[styles.label, labelColor]}>
                  {getTabLabel(route.name)}
                </Animated.Text>
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ─── Export ───────────────────────────────────────────────────────────────────

export default function LiquidGlassTabBar(props: BottomTabBarProps) {
  if (Platform.OS === 'ios') return <IOSTabBar {...props} />;
  return <AndroidTabBar {...props} />;
}

const styles = StyleSheet.create({
  // iOS full-width bar
  iosBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    height: 83, // 49pt tab bar + 34pt safe area (handled via paddingBottom)
  },
  iosSeparator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.3,
  },
  iosTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
  },
  iosTabInner: {
    alignItems: 'center',
    gap: 3,
  },
  iosLabel: {
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  // Android pill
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
