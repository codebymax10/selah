import React from 'react';
import {
  Pressable,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Colors } from '@/constants/Colors';
import { useAndroidTabBarVisible } from '@/lib/androidTabBarVisibility';

// Android's counterpart to the native iOS tab bar: a warm translucent vessel
// over real backdrop blur, with a clear moving lens and terracotta tint.
const SPRING = { damping: 24, stiffness: 280, mass: 0.72 };
const PILL_HEIGHT = 66;
const PILL_PADDING = 6;
const ICON_SIZE = 21;
const ACTIVE_PILL_INSET = 4;
const GLYPH_STROKE = 1.55;

type AppColors = typeof Colors[keyof typeof Colors];

const TAB_LABELS: Record<string, string> = {
  index: 'Home',
  bible: 'Bible',
  ask: 'Ask',
  study: 'Library',
};

function Glyph({ routeName, color, strokeWidth = GLYPH_STROKE }: {
  routeName: string;
  color: string;
  strokeWidth?: number;
}) {
  const common = {
    fill: 'none' as const,
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (routeName) {
    case 'index':
      return (
        <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24">
          <Path d="M4.2 11.1 12 4.7l7.8 6.4" {...common} />
          <Path d="M6.4 9.9v8.4c0 .6.5 1 1 1h9.2c.6 0 1-.4 1-1V9.9" {...common} />
          <Path d="M9.8 19.3v-4.2a2.2 2.2 0 0 1 4.4 0v4.2" {...common} />
        </Svg>
      );
    case 'bible':
      return (
        <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24">
          <Path d="M12 6.7c-1.9-1.6-4.6-2-7.5-1.4v12.4c2.9-.6 5.6-.2 7.5 1.4 1.9-1.6 4.6-2 7.5-1.4V5.3c-2.9-.6-5.6-.2-7.5 1.4Z" {...common} />
          <Path d="M12 6.7v12.4" {...common} />
        </Svg>
      );
    case 'ask':
      return (
        <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24">
          <Path d="M5.2 5.3h13.6c.7 0 1.2.5 1.2 1.2v9.1c0 .7-.5 1.2-1.2 1.2h-7.4l-4.8 3v-3H5.2c-.7 0-1.2-.5-1.2-1.2V6.5c0-.7.5-1.2 1.2-1.2Z" {...common} />
          <Path d="M9.4 9.3c.1-1.2 1-2 2.4-2 1.5 0 2.5.9 2.5 2.1 0 1-.6 1.5-1.4 2.1-.7.5-1 1-1 1.7" {...common} />
          <Circle cx={11.9} cy={15} r={0.75} fill={color} />
        </Svg>
      );
    case 'study':
      return (
        <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24">
          <Path d="M7.1 4.4h8.1c.9 0 1.7.8 1.7 1.7v13.2L12 16l-4.9 3.3V4.4Z" {...common} />
          <Path d="M9.6 4.4V3.2h7.3c1.1 0 2 .9 2 2v11.6" {...common} />
        </Svg>
      );
    default:
      return null;
  }
}

function TabIcon({
  routeName,
  index,
  activeIndex,
  colors,
}: {
  routeName: string;
  index: number;
  activeIndex: SharedValue<number>;
  colors: AppColors;
}) {
  const inactiveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [1, 0, 1], 'clamp'),
  }));
  const activeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0, 1, 0], 'clamp'),
    transform: [
      { scale: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0.9, 1, 0.9], 'clamp') },
    ],
  }));

  return (
    <View style={styles.iconBox}>
      <Animated.View style={[styles.iconLayer, inactiveStyle]}>
        <Glyph routeName={routeName} color={colors.iconInactive} />
      </Animated.View>
      <Animated.View style={[styles.iconLayer, activeStyle]}>
        <Glyph routeName={routeName} color={colors.iconActive} strokeWidth={1.75} />
      </Animated.View>
    </View>
  );
}

function TabItem({
  route,
  index,
  focused,
  activeIndex,
  colors,
  accessibilityLabel,
  testID,
  onPress,
  onLongPress,
}: {
  route: { key: string; name: string };
  index: number;
  focused: boolean;
  activeIndex: SharedValue<number>;
  colors: AppColors;
  accessibilityLabel?: string;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const pressed = useSharedValue(0);
  const label = TAB_LABELS[route.name];

  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: pressed.value * 1.25 },
      { scale: 1 - pressed.value * 0.035 },
    ],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      activeIndex.value,
      [index - 0.5, index, index + 0.5],
      [colors.iconInactive, colors.iconActive, colors.iconInactive],
    ),
    opacity: interpolate(activeIndex.value, [index - 0.5, index, index + 0.5], [0.88, 1, 0.88], 'clamp'),
  }));

  if (!label) return null;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: focused }}
      testID={testID}
      android_ripple={{ color: colors.indicator, borderless: false }}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => { pressed.value = withSpring(1, SPRING); }}
      onPressOut={() => { pressed.value = withSpring(0, SPRING); }}
      style={styles.tabButton}
    >
      <Animated.View style={[styles.tabContent, contentStyle]}>
        <TabIcon
          routeName={route.name}
          index={index}
          activeIndex={activeIndex}
          colors={colors}
        />
        <Animated.Text
          numberOfLines={1}
          style={[styles.label, focused && styles.activeLabel, labelStyle]}
        >
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

export default function LamplightTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const visible = useAndroidTabBarVisible();
  const visibleRoutes = state.routes.filter(route => route.name !== 'account');
  const activeRoute = state.routes[state.index];
  const visibleActiveIndex = visibleRoutes.findIndex(route => route.key === activeRoute?.key);
  const activeIndex = useSharedValue(visibleActiveIndex >= 0 ? visibleActiveIndex : 0);
  const visibilityProgress = useSharedValue(visible ? 1 : 0);
  // The rail's width is fully determined by the window, outer padding, and
  // maxWidth. Seed it synchronously so the active lens exists on Home's first
  // painted frame instead of popping in after onLayout.
  const expectedRailWidth = Math.max(
    0,
    Math.min(windowWidth - 48, 356) - PILL_PADDING * 2,
  );
  const [railWidth, setRailWidth] = React.useState(expectedRailWidth);
  const tabWidth = railWidth / Math.max(visibleRoutes.length, 1);

  React.useEffect(() => {
    setRailWidth(expectedRailWidth);
  }, [expectedRailWidth]);

  React.useEffect(() => {
    // Account is a navigator route but intentionally has no tab-bar button.
    // Keep the lens on the last visible tab instead of animating it to the
    // hidden route's index beyond the edge of the rail.
    if (visibleActiveIndex >= 0) {
      activeIndex.value = withSpring(visibleActiveIndex, SPRING);
    }
  }, [activeIndex, visibleActiveIndex]);

  React.useEffect(() => {
    visibilityProgress.value = withSpring(visible ? 1 : 0, {
      damping: 22,
      stiffness: 210,
      mass: 0.9,
    });
  }, [visibilityProgress, visible]);

  const visibilityStyle = useAnimatedStyle(() => ({
    transform: [{
      translateY: (1 - visibilityProgress.value)
        * (PILL_HEIGHT + Math.max(insets.bottom, 10) + 24),
    }],
  }), [insets.bottom]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      activeIndex.value,
      [visibleRoutes.length - 1, visibleRoutes.length - 0.45],
      [1, 0],
      'clamp',
    ),
    transform: [{ translateX: activeIndex.value * tabWidth }],
  }), [tabWidth, visibleRoutes.length]);

  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[
        styles.outerContainer,
        { bottom: Math.max(insets.bottom, 10) + 10 },
        visibilityStyle,
      ]}
    >
      {/* Android paints the elevation shadow in shadowColor: the dark theme's
          near-white text would cast a pale halo under the pill, so keep it
          ink-black there. */}
      <View
        style={[
          styles.shadowShell,
          {
            backgroundColor: colors.glassShadowSurface,
            shadowColor: scheme === 'light' ? colors.text : '#000000',
          },
        ]}
      >
        <View
          onLayout={(event) => {
            setRailWidth(event.nativeEvent.layout.width - PILL_PADDING * 2);
          }}
          style={[
            styles.pill,
            {
              borderColor: colors.glassBorder,
            },
          ]}
        >
          <BlurView
            intensity={48}
            blurReductionFactor={2}
            tint={scheme === 'light' ? 'default' : 'systemUltraThinMaterialDark'}
            experimentalBlurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[colors.glassTintTop, colors.glassTintBottom]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            pointerEvents="none"
            style={[styles.topHighlight, { backgroundColor: colors.glassHighlight }]}
          />

          {tabWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.indicator,
                {
                  left: PILL_PADDING + ACTIVE_PILL_INSET,
                  width: tabWidth - ACTIVE_PILL_INSET * 2,
                  borderColor: colors.glassSelectionBorder,
                },
                indicatorStyle,
              ]}
            >
              <BlurView
                intensity={58}
                // Android 11's RenderScript blur caps the native radius at 25.
                // 58 / 2.5 = 23.2, safely below that limit.
                blurReductionFactor={2.5}
                tint={scheme === 'light' ? 'default' : 'systemUltraThinMaterialDark'}
                experimentalBlurMethod="dimezisBlurView"
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                colors={[colors.glassSelectionTop, colors.glassSelectionBottom]}
                style={StyleSheet.absoluteFill}
              />
              <View style={[styles.lensHighlight, { backgroundColor: colors.glassHighlight }]} />
            </Animated.View>
          )}

          {visibleRoutes.map((route, index) => {
            const focused = route.key === activeRoute?.key;
            const options = descriptors[route.key]?.options;

            return (
              <TabItem
                key={route.key}
                route={route}
                index={index}
                focused={focused}
                activeIndex={activeIndex}
                colors={colors}
                accessibilityLabel={options?.tabBarAccessibilityLabel}
                testID={options?.tabBarButtonTestID}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });

                  if (!focused && !event.defaultPrevented) {
                    Haptics.selectionAsync();
                    navigation.navigate(route.name, route.params);
                  }
                }}
                onLongPress={() => {
                  navigation.emit({ type: 'tabLongPress', target: route.key });
                }}
              />
            );
          })}
        </View>
      </View>
    </Animated.View>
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
  shadowShell: {
    width: '100%',
    maxWidth: 356,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    elevation: 10,
    shadowOpacity: 0.11,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingHorizontal: PILL_PADDING,
  },
  indicator: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    borderRadius: (PILL_HEIGHT - 10) / 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    elevation: 2,
  },
  topHighlight: {
    position: 'absolute',
    top: 1,
    left: 18,
    right: 18,
    height: StyleSheet.hairlineWidth,
    borderRadius: 1,
  },
  lensHighlight: {
    position: 'absolute',
    top: 1,
    left: 10,
    right: 10,
    height: StyleSheet.hairlineWidth,
    borderRadius: 1,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    borderRadius: (PILL_HEIGHT - PILL_PADDING * 2) / 2,
    overflow: 'hidden',
  },
  tabContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconBox: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLayer: {
    position: 'absolute',
  },
  label: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.1,
  },
  activeLabel: {
    fontFamily: 'Newsreader_600SemiBold',
  },
});
