import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeInsets } from '@/lib/useSafeInsets';

// Screens without a fixed header (Home, Ask, Account) scroll their content
// under a transparent status bar, where it ran into the clock. The shield
// repaints the screen's own background over that strip — the same layers,
// full-screen size, clipped to the inset — so content slides cleanly under it
// with no seam against a textured or gradient background.
export default function StatusBarShield({ background }: { background: ReactNode }) {
  const insets = useSafeInsets();
  const { height } = useWindowDimensions();
  if (insets.top <= 0) return null;
  return (
    <View pointerEvents="none" style={[styles.shield, { height: insets.top }]}>
      <View style={{ height }}>{background}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shield: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
