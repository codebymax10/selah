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

const LiquidGlassView = Platform.OS === 'web'
  ? View
  : requireNativeViewManager<LiquidGlassViewProps>('LiquidGlass');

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
const _module = (() => {
  try { return requireNativeModule('NativeTabBar'); } catch { return null; }
})();

const _emitter = _module ? new EventEmitter(_module as any) : null;

export const NativeTabBar = {
  install:          (tabs: TabConfig[]) => _module?.install(tabs),
  setSelectedIndex: (index: number)     => _module?.setSelectedIndex(index),
  setVisible:       (visible: boolean, animated: boolean) => _module?.setVisible(visible, animated),
  addTabPressListener: (cb: (index: number) => void) =>
    (_emitter as any)?.addListener('onTabPress', (e: { index: number }) => cb(e.index)),
};
