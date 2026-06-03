import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  useColorScheme,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, useCallback } from 'react';
import { Colors } from '@/constants/Colors';
import { BIBLE_BOOKS, isTranslation, translationSupportsBook } from '@/constants/BibleBooks';
import { fetchChapter } from '@/lib/bibleApi';
import type { BibleVerse } from '@/lib/bibleApi';
import type { Translation } from '@/constants/BibleBooks';

export default function ChapterScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { book: bookId, chapter, translation } = useLocalSearchParams<{
    book: string;
    chapter: string;
    translation: string;
  }>();

  const bookMeta = BIBLE_BOOKS.find(b => b.id === bookId);
  const bookName = bookMeta?.name ?? bookId;
  const chapterNum = Number(chapter);
  const requestedTranslation = isTranslation(translation) ? translation : 'kjv';
  const translationId: Translation = bookMeta && !translationSupportsBook(requestedTranslation, bookMeta)
    ? 'kjv'
    : requestedTranslation;

  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await fetchChapter(bookId, chapterNum, translationId);
      setVerses(data.verses);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [bookId, chapterNum, translationId]);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Back row */}
      <View style={[styles.backRow, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color={colors.accent} />
          <Text style={[styles.backLabel, { color: colors.accent }]}>{bookName}</Text>
        </Pressable>
      </View>

      {/* Title */}
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.text }]}>
          {bookName} {chapterNum}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {translationId.toUpperCase()}
        </Text>
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <View style={[styles.errorCard, { backgroundColor: colors.surface }]}>
            <Ionicons name="cloud-offline-outline" size={32} color={colors.textSecondary} />
            <Text style={[styles.errorText, { color: colors.text }]}>Unable to load chapter</Text>
            <Pressable onPress={load} style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}>
              <Text style={[styles.retryLabel, { color: colors.accent }]}>Try again</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={verses}
          keyExtractor={(item) => String(item.verse)}
          contentContainerStyle={[styles.verseList, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.verseRow}>
              <Text style={[styles.verseNumber, { color: colors.accent }]}>{item.verse}</Text>
              <Text style={[styles.verseText, { color: colors.text }]}>{item.text.trim()}</Text>
            </View>
          )}
        />
      )}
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
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.8,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorCard: {
    width: '100%',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    gap: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  verseList: {
    paddingHorizontal: 24,
    gap: 0,
  },
  verseRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
  },
  verseNumber: {
    fontSize: 12,
    fontFamily: 'Newsreader_600SemiBold',
    width: 22,
    paddingTop: 4,
    textAlign: 'right',
    flexShrink: 0,
  },
  verseText: {
    flex: 1,
    fontSize: 17,
    lineHeight: 28,
    fontFamily: 'Newsreader_400Regular',
  },
});
