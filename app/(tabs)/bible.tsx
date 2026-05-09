import {
  View,
  Text,
  SectionList,
  Pressable,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { OLD_TESTAMENT, NEW_TESTAMENT } from '@/constants/BibleBooks';
import type { BibleBook, Translation } from '@/constants/BibleBooks';
import { useTranslation } from '@/lib/useTranslation';

const SECTIONS = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

const TRANSLATIONS: { label: string; value: Translation }[] = [
  { label: 'KJV', value: 'kjv' },
  { label: 'WEB', value: 'web' },
];

export default function BibleScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [translation, setTranslation] = useTranslation();

  function openBook(book: BibleBook) {
    router.push(`/bible/${book.id}/chapters?translation=${translation}` as any);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SectionList
        sections={SECTIONS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 84 },
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Bible</Text>
            <View style={[styles.toggleContainer, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
              {TRANSLATIONS.map(({ label, value }) => {
                const active = translation === value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setTranslation(value)}
                    style={[
                      styles.togglePill,
                      active && { backgroundColor: colors.accentSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        styles.toggleLabel,
                        { color: active ? colors.accent : colors.textSecondary },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styles.sectionHeader, { color: colors.textSecondary, backgroundColor: colors.background }]}>
            {section.title}
          </Text>
        )}
        renderItem={({ item, index, section }) => {
          const isLast = index === section.data.length - 1;
          return (
            <Pressable
              onPress={() => openBook(item)}
              style={({ pressed }) => [
                styles.bookRow,
                {
                  backgroundColor: colors.surface,
                  opacity: pressed ? 0.7 : 1,
                },
                index === 0 && styles.bookRowFirst,
                isLast && styles.bookRowLast,
              ]}
            >
              <Text style={[styles.bookName, { color: colors.text }]}>{item.name}</Text>
              <View style={styles.bookRowRight}>
                <Text style={[styles.chapterCount, { color: colors.textSecondary }]}>
                  {item.chapters} ch
                </Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              </View>
            </Pressable>
          );
        }}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.background }]} />
        )}
        stickySectionHeadersEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 24,
    gap: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  title: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 3,
    gap: 2,
  },
  togglePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 7,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 8,
    marginTop: 20,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  bookRowFirst: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  bookRowLast: {
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  bookName: {
    fontSize: 16,
    fontWeight: '400',
  },
  bookRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chapterCount: {
    fontSize: 13,
    fontWeight: '400',
  },
  separator: {
    height: 1,
  },
});
