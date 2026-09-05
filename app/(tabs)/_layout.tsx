import { Tabs } from 'expo-router';
import { InteractionManager, Platform, useColorScheme } from 'react-native';
import { useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { NativeTabBar } from '@/modules/liquid-glass';
import { isLaunchCoverReleased, subscribeLaunchCover } from '@/lib/launchCover';
import LamplightTabBar from '@/components/ui/LamplightTabBar';
import { Colors } from '@/constants/Colors';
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

// Tab screens are lazy-mounted, so the first tap on Bible/Ask/Library used to
// pay the screen's full first mount (Bible builds a whole chapter word-by-word)
// — the bar flipped instantly while the screen lagged ~1s behind. Pre-mount
// them offscreen once Home has settled; taps then just reveal a built tree.
// Staggered so each mount commits in its own frame instead of one long JS
// block. 'account' is left lazy: it mounts an entrance animation that should
// play on the user's first real visit, and it isn't on the tab bar anyway.
const PRELOAD_TABS = ['bible', 'ask', 'study'];

function usePreloadTabs(navigation: BottomTabBarProps['navigation']) {
  const navRef = useRef(navigation);
  navRef.current = navigation;

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const task = InteractionManager.runAfterInteractions(() => {
      PRELOAD_TABS.forEach((name, i) => {
        timers.push(setTimeout(() => navRef.current.preload(name), 400 + i * 400));
      });
    });
    return () => {
      task.cancel();
      timers.forEach(clearTimeout);
    };
  }, []);
}

// Module-level refs so the event listener closure always reads the latest values
// without needing to be re-registered on every render.
let _navigate: ((name: string) => void) | null = null;
let _routes: string[] = [];
let _currentIndex = 0;

// Rendered as the tabBar prop so it receives the tab navigator's navigation
// directly — same object LamplightTabBar uses to switch tabs (proven to work).
function IOSNativeTabBar({ navigation, state }: BottomTabBarProps) {
  const installed = useRef(false);
  usePreloadTabs(navigation);

  // Keep module-level refs current every render (synchronous, always fresh).
  _navigate = (name: string) => navigation.navigate(name as never);
  _routes   = state.routes.map(r => r.name);
  _currentIndex = state.index;

  // The native UITabBar lives on the window, ABOVE the React launch cover, so
  // a bar installed while the cover is still up shows over the "S" a beat
  // before the first screen is uncovered (hiding it right after install still
  // leaked one frame — install and hide are separate main-queue turns).
  // Install it the moment the cover releases instead: the bar exists within a
  // frame, as the fade begins, and never earlier.
  useEffect(() => {
    if (installed.current) return;
    const install = () => {
      installed.current = true;
      NativeTabBar.install(TABS);
      NativeTabBar.setSelectedIndex(_currentIndex);
    };
    if (isLaunchCoverReleased()) {
      install();
      return;
    }
    return subscribeLaunchCover(install);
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

function AndroidTabBar(props: BottomTabBarProps) {
  usePreloadTabs(props.navigation);
  return <LamplightTabBar {...props} />;
}

export default function TabLayout() {
  const scheme = useColorScheme() ?? 'light';
  useEffect(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(true, false);
  }, []);

  return (
    <Tabs
      tabBar={
        Platform.OS === 'ios'
          ? (props) => <IOSNativeTabBar {...props} />
          : (props) => <AndroidTabBar {...props} />
      }
      screenOptions={{
        headerShown: false,
        // Bottom tabs own a scene container inside the cream root stack. Its
        // default navigation-theme background is white, which Android can show
        // for a frame while the first Home scene attaches after auth. Keep that
        // intermediate surface on the same parchment color as the handoff veil.
        sceneStyle: { backgroundColor: Colors[scheme].launchBackground },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bible" />
      <Tabs.Screen name="ask" />
      <Tabs.Screen name="study" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}
