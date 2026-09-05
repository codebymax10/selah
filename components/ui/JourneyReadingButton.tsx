import React from 'react';
import { Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import LiquidGlassView from '@/modules/liquid-glass';

export default function JourneyReadingButton({ label, onPress }: {
  label?: string;
  onPress: () => void;
}) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  // Done is tinted terracotta THROUGH the glass so it reads on the cream page
  // (plain glass on cream all but vanishes); exit stays clear glass with a
  // visible edge. Both cast a shadow from a wrapper — the clipped surface can't.
  const primary = !!label;
  const ink = primary ? '#FFF7EE' : colors.text;
  return (
    <View style={[label ? styles.wide : styles.circle, styles.shadow, { shadowColor: primary ? colors.accent : '#3A2A1A' }]}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? 'Close reading'}
      onPress={onPress}
      hitSlop={label ? undefined : 8}
      style={({ pressed }) => [
        styles.surface,
        styles.button,
        { borderColor: primary ? 'rgba(120, 54, 22, 0.35)' : colors.glassBorder, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {/* Keep the native glass childless: its UIKit effect subview shifts
          Fabric's child indices and crashes when nested RN content unmounts. */}
      {Platform.OS === 'ios' ? (
        <LiquidGlassView
          pointerEvents="none"
          glassStyle="regular"
          cornerRadius={26}
          tintColor={primary ? colors.accent : undefined}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <BlurView
          pointerEvents="none"
          intensity={42}
          tint={scheme}
          experimentalBlurMethod="dimezisBlurView"
          style={[StyleSheet.absoluteFillObject, { backgroundColor: primary ? colors.accent : colors.tabBarBg, borderRadius: 26 }]}
        />
      )}
      <Ionicons name={label ? 'checkmark' : 'close'} size={20} color={ink} />
      {label ? <Text style={[styles.label, { color: ink }]}>{label}</Text> : null}
    </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { height: 52, borderRadius: 26, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  shadow: { borderRadius: 26, shadowOpacity: 0.28, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  circle: { width: 52 },
  wide: { flex: 1 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontSize: 17, fontWeight: '600', includeFontPadding: false },
});
