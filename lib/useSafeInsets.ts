import { Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

import { flooredTopInset } from './safeInsets';

// Drop-in replacement for useSafeAreaInsets whose top inset never collapses to 0
// on Android devices that misreport window insets (see lib/safeInsets.ts).
export function useSafeInsets(): EdgeInsets {
  const insets = useSafeAreaInsets();
  const top = flooredTopInset(insets.top, StatusBar.currentHeight ?? undefined, Platform.OS === 'android');
  return top === insets.top ? insets : { ...insets, top };
}
