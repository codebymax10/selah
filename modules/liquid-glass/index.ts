import { requireNativeModule, requireNativeViewManager, EventEmitter } from 'expo-modules-core';
import { Platform, View, ViewProps } from 'react-native';

// ─── LiquidGlassView ────────────────────────────────────────────────────────

export type GlassStyle = 'regular' | 'clear';

export type LiquidGlassViewProps = ViewProps & {
  cornerRadius?: number;
  glassStyle?: GlassStyle;
  tintColor?: string;
  interactive?: boolean;
};

const LiquidGlassView = Platform.OS === 'ios'
  ? requireNativeViewManager<LiquidGlassViewProps>('LiquidGlass')
  : View;

export default LiquidGlassView;

// ─── NativeTabBar ────────────────────────────────────────────────────────────

export type TabConfig = {
  title: string;
  icon: string;
  selectedIcon?: string;
};

// requireNativeModule returns the real Expo module proxy, which correctly
// exposes the event subscription methods that EventEmitter depends on.
// NativeModulesProxy (the old pattern) returns an RN bridge proxy that
// silently drops Expo event subscriptions.
const _module = Platform.OS === 'ios' ? (() => {
  try { return requireNativeModule('NativeTabBar'); } catch { return null; }
})() : null;

const _emitter = _module ? new EventEmitter(_module as any) : null;

const _launchScreenModule = Platform.OS === 'android' ? (() => {
  try { return requireNativeModule('SelahLaunchScreen'); } catch { return null; }
})() : null;

export const NativeLaunchScreen = {
  hide: () => _launchScreenModule?.hide(),
};

export const NativeTabBar = {
  install:          (tabs: TabConfig[]) => _module?.install(tabs),
  setSelectedIndex: (index: number)     => _module?.setSelectedIndex(index),
  setVisible:       (visible: boolean, animated: boolean) => _module?.setVisible(visible, animated),
  setAppearance:    (scheme: 'light' | 'dark', windowStyle: 'light' | 'dark' | 'unspecified') =>
    _module?.setAppearance(scheme, windowStyle),
  addTabPressListener: (cb: (index: number) => void) =>
    (_emitter as any)?.addListener('onTabPress', (e: { index: number }) => cb(e.index)),
};

// ─── SelahWidgets ────────────────────────────────────────────────────────────

// The iOS widgets' data hand-off (see lib/widgets/syncWidgets.ts). Absent on
// Android and on any binary built before the widgets shipped — every call is
// then a no-op, so JS stays safe on older native code.
const _widgetsModule = Platform.OS === 'ios' ? (() => {
  try { return requireNativeModule('SelahWidgets'); } catch { return null; }
})() : null;

export const SelahWidgets = {
  available: !!_widgetsModule,
  setSnapshot: async (json: string): Promise<boolean> =>
    _widgetsModule ? !!(await _widgetsModule.setSnapshot(json)) : false,
  installedKinds: async (): Promise<string[]> => {
    if (!_widgetsModule) return [];
    try {
      const kinds = await _widgetsModule.installedKinds();
      return Array.isArray(kinds) ? kinds.filter((k: unknown): k is string => typeof k === 'string') : [];
    } catch {
      return [];
    }
  },
};
