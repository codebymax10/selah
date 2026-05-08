import { Tabs, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { NativeTabBar } from '@/modules/liquid-glass';
import LiquidGlassTabBar from '@/components/ui/LiquidGlassTabBar';

const TABS = [
  { title: 'Home',  icon: 'house',  selectedIcon: 'house.fill' },
  { title: 'Bible', icon: 'book',   selectedIcon: 'book.fill'  },
];

const ROUTES: Array<'/(tabs)' | '/(tabs)/bible'> = ['/(tabs)', '/(tabs)/bible'];

const SEGMENT_TO_INDEX: Record<string, number> = {
  '(tabs)': 0,
  'bible':  1,
};

export default function TabLayout() {
  const router   = useRouter();
  const segments = useSegments();
  const installed = useRef(false);

  const activeIndex = SEGMENT_TO_INDEX[segments[segments.length - 1] ?? '(tabs)'] ?? 0;

  // Install the native UITabBarController once on mount
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    if (!installed.current) {
      NativeTabBar.install(TABS);
      installed.current = true;
    }
    const sub = NativeTabBar.addTabPressListener((index) => {
      router.replace(ROUTES[index]);
    });
    return () => sub?.remove();
  }, []);

  // Keep native selection in sync when React Navigation changes the route
  useEffect(() => {
    if (Platform.OS === 'ios') {
      NativeTabBar.setSelectedIndex(activeIndex);
    }
  }, [activeIndex]);

  return (
    <Tabs
      // iOS: native UITabBarController handles the tab bar, hide the JS one
      tabBar={Platform.OS === 'ios' ? () => null : (props) => <LiquidGlassTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bible" />
    </Tabs>
  );
}
