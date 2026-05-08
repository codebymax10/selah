import { ScrollView, View, Text, StyleSheet, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';

const DAILY_VERSE = {
  text: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.',
  reference: 'John 3:16',
  translation: 'NIV',
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 32,
          paddingBottom: insets.bottom + 84,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Greeting */}
      <View style={styles.greetingSection}>
        <Text style={[styles.greetingLabel, { color: colors.textSecondary }]}>
          {getGreeting()}
        </Text>
        <Text style={[styles.greetingTitle, { color: colors.text }]}>
          What's on your heart?
        </Text>
      </View>

      {/* Daily Verse Card */}
      <View
        style={[
          styles.verseCard,
          {
            backgroundColor: colors.surface,
            shadowColor: scheme === 'dark' ? '#000' : '#1A1814',
          },
        ]}
      >
        <Text style={[styles.verseEyebrow, { color: colors.textSecondary }]}>
          VERSE OF THE DAY
        </Text>
        <Text style={[styles.verseText, { color: colors.text }]}>
          "{DAILY_VERSE.text}"
        </Text>
        <Text style={[styles.verseReference, { color: colors.accent }]}>
          — {DAILY_VERSE.reference} ({DAILY_VERSE.translation})
        </Text>
      </View>

      {/* Quick Actions */}
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        QUICK ACCESS
      </Text>
      <View style={styles.actionsRow}>
        <View
          style={[
            styles.actionCard,
            {
              backgroundColor: colors.surface,
              shadowColor: scheme === 'dark' ? '#000' : '#1A1814',
            },
          ]}
        >
          <Ionicons name="book-outline" size={24} color={colors.accent} />
          <Text style={[styles.actionLabel, { color: colors.text }]}>
            Continue Reading
          </Text>
        </View>
        <View
          style={[
            styles.actionCard,
            {
              backgroundColor: colors.surface,
              shadowColor: scheme === 'dark' ? '#000' : '#1A1814',
            },
          ]}
        >
          <Ionicons name="bookmark-outline" size={24} color={colors.accent} />
          <Text style={[styles.actionLabel, { color: colors.text }]}>
            Bookmarks
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    gap: 24,
  },
  greetingSection: {
    gap: 6,
  },
  greetingLabel: {
    fontSize: 14,
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  greetingTitle: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  verseCard: {
    borderRadius: 20,
    padding: 24,
    gap: 14,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  verseEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
  },
  verseText: {
    fontSize: 18,
    fontStyle: 'italic',
    lineHeight: 28,
    fontWeight: '400',
  },
  verseReference: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: -8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 14,
  },
  actionCard: {
    flex: 1,
    borderRadius: 16,
    padding: 20,
    gap: 12,
    alignItems: 'flex-start',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
});
