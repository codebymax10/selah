import { NativeModulesProxy, EventEmitter } from 'expo-modules-core';
import { requireNativeViewManager } from 'expo-modules-core';
import { ViewProps } from 'react-native';

// ─── LiquidGlassView ────────────────────────────────────────────────────────

export type GlassStyle = 'regular' | 'clear';

export type LiquidGlassViewProps = ViewProps & {
  cornerRadius?: number;
  glassStyle?: GlassStyle;
  tintColor?: string;
  interactive?: boolean;
};

export default requireNativeViewManager<LiquidGlassViewProps>('LiquidGlass');

// ─── NativeTabBar ────────────────────────────────────────────────────────────

export type TabConfig = {
  title: string;
  icon: string;
  selectedIcon?: string;
};

const _module = NativeModulesProxy.NativeTabBar as {
  install: (tabs: TabConfig[]) => void;
  setSelectedIndex: (index: number) => void;
} | null;

const _emitter = _module ? new EventEmitter(_module as any) : null as any;

export const NativeTabBar = {
  install: (tabs: TabConfig[]) => _module?.install(tabs),
  setSelectedIndex: (index: number) => _module?.setSelectedIndex(index),
  addTabPressListener: (cb: (index: number) => void) =>
    _emitter?.addListener('onTabPress', (e: { index: number }) => cb(e.index)),
};
