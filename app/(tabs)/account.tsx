import { Alert, View, Text, StyleSheet, Pressable, useColorScheme } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/Colors';
import { useAppearance } from '@/lib/useAppearance';
import type { AppearanceMode } from '@/lib/useAppearance';
import {
  clearOnboardingProfile,
  GOAL_LABELS,
  NEED_LABELS,
  REASON_LABELS,
  STYLE_LABELS,
  useOnboardingProfile,
} from '@/lib/useOnboardingProfile';

const APPEARANCE_OPTIONS: { value: AppearanceMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light',  label: 'Light'  },
  { value: 'dark',   label: 'Dark'   },
];

export default function AccountScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [appearanceMode, setAppearanceMode] = useAppearance();
  const { profile } = useOnboardingProfile();

  function restartOnboarding() {
    Alert.alert(
      'Restart onboarding?',
      'This will replace your Selah setup preferences. Saved notes, highlights, and reading history will remain.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restart',
          style: 'default',
          onPress: async () => {
            await clearOnboardingProfile();
            router.replace('/onboarding');
          },
        },
      ],
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.screenTitle, { color: colors.text }]}>Account</Text>

      {profile && (
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>Selah</Text>
          <View style={[styles.profileCard, { backgroundColor: colors.surface }]}>
            <View style={styles.profileHeader}>
              <View>
                <Text style={[styles.profileName, { color: colors.text }]}>{profile.name}</Text>
                <Text style={[styles.profileSub, { color: colors.textSecondary }]}>
                  {REASON_LABELS[profile.reason]} / {GOAL_LABELS[profile.goal]}
                </Text>
              </View>
              <Pressable
                onPress={restartOnboarding}
                style={({ pressed }) => [
                  styles.restartButton,
                  { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.68 : 1 },
                ]}
              >
                <Text style={[styles.restartText, { color: colors.accent }]}>Restart</Text>
              </Pressable>
            </View>
            <Text style={[styles.focusText, { color: colors.textSecondary }]}>
              Needs: {profile.needs.map(item => NEED_LABELS[item]).join(', ')}
            </Text>
            <Text style={[styles.focusText, { color: colors.textSecondary }]}>
              Style: {STYLE_LABELS[profile.style]}
            </Text>
          </View>
        </View>
      )}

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
    marginBottom: 24,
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
  profileCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 14,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  profileName: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Newsreader_600SemiBold',
  },
  profileSub: {
    fontSize: 14,
    marginTop: 4,
    fontFamily: 'Newsreader_400Regular',
  },
  focusText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Newsreader_400Regular',
  },
  restartButton: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  restartText: {
    fontSize: 14,
    fontWeight: '700',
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
