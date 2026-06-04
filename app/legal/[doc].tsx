import { View, Text, StyleSheet, Pressable, ScrollView, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

type DocKey = 'privacy' | 'terms';

const DOCS: Record<DocKey, { kicker: string; title: string }> = {
  privacy: { kicker: 'LEGAL', title: 'Privacy Policy' },
  terms: { kicker: 'LEGAL', title: 'Terms of Use' },
};

export default function LegalScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { doc } = useLocalSearchParams<{ doc: string }>();
  const key: DocKey = doc === 'terms' ? 'terms' : 'privacy';
  const meta = DOCS[key];

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Ionicons name="chevron-back" size={22} color={p.ink2} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 60 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.datelineRow}>
          <View style={[styles.datelineTick, { backgroundColor: p.ink4 }]} />
          <Text style={[styles.dateline, { color: p.ink4 }]}>{meta.kicker}</Text>
        </View>

        <Text style={[styles.title, { color: p.ink }]}>{meta.title}</Text>

        <View style={[styles.rule, { backgroundColor: p.rule }]} />

        <Text style={[styles.body, { color: p.ink3 }]}>
          This document is being prepared and will be available here soon.
        </Text>
      </ScrollView>
    </View>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    rule: 'rgba(120, 92, 60, 0.13)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
  },
  dark: {
    bg: '#0A0B0D',
    rule: 'rgba(255, 255, 255, 0.10)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
  },
} as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 14, paddingBottom: 6 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 22 },

  datelineRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14, paddingHorizontal: 4 },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1 },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },

  title: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.6,
    includeFontPadding: false,
    paddingHorizontal: 4,
  },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: 24, marginHorizontal: 4 },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 28,
    paddingHorizontal: 4,
  },
});
