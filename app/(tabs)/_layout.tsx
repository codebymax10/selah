import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { NativeTabBar } from '@/modules/liquid-glass';
import LiquidGlassTabBar from '@/components/ui/LiquidGlassTabBar';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

const TABS = [
  { title: 'Home',    icon: 'house',        selectedIcon: 'house.fill'        },
  { title: 'Bible',   icon: 'book',         selectedIcon: 'book.fill'         },
  { title: 'Ask',     icon: 'questionmark.bubble', selectedIcon: 'questionmark.bubble.fill' },
  { title: 'Library', icon: 'book.closed', selectedIcon: 'book.closed.fill' },
];
// NOTE: 'account' stays a registered <Tabs.Screen> below so router.navigate
// to it still resolves — it just no longer has a tab-bar button. The Home
// header avatar is now the entry point.

// Module-level refs so the event listener closure always reads the latest values
// without needing to be re-registered on every render.
let _navigate: ((name: string) => void) | null = null;
let _routes: string[] = [];
let _currentIndex = 0;

// Rendered as the tabBar prop so it receives the tab navigator's navigation
// directly — same object LiquidGlassTabBar uses to switch tabs (proven to work).
function IOSNativeTabBar({ navigation, state }: BottomTabBarProps) {
  const installed = useRef(false);

  // Keep module-level refs current every render (synchronous, always fresh).
  _navigate = (name: string) => navigation.navigate(name as never);
  _routes   = state.routes.map(r => r.name);
  _currentIndex = state.index;

  useEffect(() => {
    if (installed.current) return;
    installed.current = true;
    NativeTabBar.install(TABS);
  }, []);

  // Sync the native bar when the active tab changes via back-nav / deep links.
  useEffect(() => {
    NativeTabBar.setSelectedIndex(state.index);
  }, [state.index]);

  // Forward native taps → tab navigator. Closure reads module-level refs so
  // it always has the latest navigate + routes without being re-registered.
  useEffect(() => {
    const sub = NativeTabBar.addTabPressListener((index) => {
      const name = _routes[index];
      if (name) {
        // Selection tick on an actual tab change — matches the Android tab bar
        // and gives the native UITabBar the premium feel it otherwise lacks.
        if (index !== _currentIndex) Haptics.selectionAsync();
        _navigate?.(name);
      }
    });
    return () => sub?.remove();
  }, []);

  return null; // UITabBarController provides all the visuals
}

export default function TabLayout() {
  useEffect(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(true, false);
  }, []);

  return (
    <Tabs
      tabBar={
        Platform.OS === 'ios'
          ? (props) => <IOSNativeTabBar {...props} />
          : (props) => <LiquidGlassTabBar {...props} />
      }
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bible" />
      <Tabs.Screen name="ask" />
      <Tabs.Screen name="study" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}
