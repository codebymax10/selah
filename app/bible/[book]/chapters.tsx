import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { BIBLE_BOOKS } from '@/constants/BibleBooks';

export default function ChaptersScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { book: bookId, translation } = useLocalSearchParams<{ book: string; translation: string }>();

  const bookMeta = BIBLE_BOOKS.find(b => b.id === bookId);
  const chapterCount = bookMeta?.chapters ?? 0;
  const bookName = bookMeta?.name ?? bookId;

  const chapters = Array.from({ length: chapterCount }, (_, i) => i + 1);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Back row */}
      <View style={[styles.backRow, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color={colors.accent} />
          <Text style={[styles.backLabel, { color: colors.accent }]}>Bible</Text>
        </Pressable>
      </View>

      {/* Title */}
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.text }]}>{bookName}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {chapterCount} chapter{chapterCount !== 1 ? 's' : ''}
        </Text>
      </View>

      {/* Chapter grid */}
      <FlatList
        data={chapters}
        keyExtractor={(item) => String(item)}
        numColumns={6}
        contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push(`/bible/${bookId}/${item}?translation=${translation}` as any)
            }
            style={({ pressed }) => [
              styles.chapterCell,
              {
                backgroundColor: colors.surface,
                shadowColor: scheme === 'dark' ? '#000' : '#1A1814',
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.chapterNumber, { color: colors.text }]}>{item}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backRow: {
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
  },
  backLabel: {
    fontSize: 16,
    fontWeight: '400',
  },
  titleRow: {
    paddingHorizontal: 24,
    paddingBottom: 20,
    gap: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '400',
  },
  grid: {
    paddingHorizontal: 24,
    gap: 10,
  },
  chapterCell: {
    flex: 1,
    margin: 4,
    aspectRatio: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  chapterNumber: {
    fontSize: 15,
    fontWeight: '500',
  },
});
