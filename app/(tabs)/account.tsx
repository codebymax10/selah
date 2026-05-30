import { View, Text, StyleSheet, Pressable, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/Colors';
import { useAppearance } from '@/lib/useAppearance';
import type { AppearanceMode } from '@/lib/useAppearance';

const APPEARANCE_OPTIONS: { value: AppearanceMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light',  label: 'Light'  },
  { value: 'dark',   label: 'Dark'   },
];

export default function AccountScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [appearanceMode, setAppearanceMode] = useAppearance();

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.screenTitle, { color: colors.text }]}>Account</Text>

      {/* Settings group */}
      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>Appearance</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Theme</Text>
          <View style={[styles.segmented, { backgroundColor: colors.accentSubtle }]}>
            {APPEARANCE_OPTIONS.map(opt => {
              const active = appearanceMode === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setAppearanceMode(opt.value)}
                  style={[
                    styles.segment,
                    active && [styles.segmentActive, { backgroundColor: colors.surface, shadowColor: colors.text }],
                  ]}
                >
                  <Text style={[
                    styles.segmentLabel,
                    { color: active ? colors.accent : colors.textSecondary },
                    active && styles.segmentLabelActive,
                  ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  screenTitle: {
    fontSize: 20,
    fontFamily: 'Newsreader_600SemiBold',
    letterSpacing: -0.3,
    marginBottom: 32,
    paddingHorizontal: 2,
  },
  group: {
    gap: 8,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: {
    fontSize: 16,
    fontFamily: 'Newsreader_400Regular',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  segment: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segmentActive: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  segmentLabelActive: {
    fontWeight: '700',
  },
});
