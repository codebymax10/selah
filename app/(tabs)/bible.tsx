import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  Pressable,
  StyleSheet,
  Modal,
  SectionList,
  Share,
  TextInput,
  useColorScheme,
  ActivityIndicator,
  Platform,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import ReAnimated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { BIBLE_BOOKS, OLD_TESTAMENT, NEW_TESTAMENT } from '@/constants/BibleBooks';
import type { BibleBook, Translation } from '@/constants/BibleBooks';
import { fetchChapter, hasCachedChapter } from '@/lib/bibleApi';
import type { BibleVerse } from '@/lib/bibleApi';
import { useLastRead } from '@/lib/useLastRead';
import { useTranslation } from '@/lib/useTranslation';
import { useLibrary } from '@/lib/useLibrary';
import { NativeTabBar } from '@/modules/liquid-glass';
import { searchVerses } from '@/lib/bibleSearch';
import type { SearchResult } from '@/lib/bibleSearch';
import { consumeVerseTarget, setVerseTarget } from '@/lib/verseTarget';

const TRANSLATIONS: { label: string; value: Translation }[] = [
  { label: 'KJV', value: 'kjv' },
  { label: 'WEB', value: 'web' },
];

const BOOK_SECTIONS = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

const HIGHLIGHT_COLORS = [
  '#F0C050', // warm golden yellow — primary
  '#C4834A', // terracotta — app accent
  '#D4929A', // dusty rose / blush
  '#87A082', // sage green — muted
  '#A89EC2', // soft lavender — muted
];

type HighlightLine = { x: number; y: number; width: number; height: number };

function VerseRow({
  verse,
  cleanText,
  isSelected,
  highlightColor,
  colors,
  onPress,
}: {
  verse: BibleVerse;
  cleanText: string;
  isSelected: boolean;
  highlightColor: string | null;
  colors: typeof Colors[keyof typeof Colors];
  onPress: () => void;
}) {
  const [lineLayout, setLineLayout] = useState<HighlightLine[]>([]);
  const HIGHLIGHT_H = 24;
  const LINE_H = 32;

  return (
    <Pressable onPress={onPress}>
      <View>
        {highlightColor
          ? lineLayout.map((line, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: line.x,
                  top: line.y + (LINE_H - HIGHLIGHT_H) / 2,
                  width: line.width,
                  height: HIGHLIGHT_H,
                  backgroundColor: highlightColor + '72',
                  borderRadius: 4,
                }}
              />
            ))
          : null}
        <Text
          style={[styles.verseBlock, { color: colors.text }]}
          onTextLayout={(e) =>
            setLineLayout(e.nativeEvent.lines.map(l => ({ x: l.x, y: l.y, width: l.width, height: l.height })))
          }
        >
          <Text style={[styles.verseNumber, { color: colors.accent }]}>{verse.verse}{'  '}</Text>
          {isSelected
            ? <Text style={{ textDecorationLine: 'underline', textDecorationColor: colors.accent }}>{cleanText}</Text>
            : cleanText
          }
        </Text>
      </View>
    </Pressable>
  );
}

export default function BibleScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [translation, setTranslation] = useTranslation();
  const [{ bookId, chapter }, setLastRead] = useLastRead();

  const { highlights: libraryHighlights, notes: libraryNotes, saveHighlight, deleteHighlight, saveNote } = useLibrary();
  const libraryHighlightsRef = useRef(libraryHighlights);
  libraryHighlightsRef.current = libraryHighlights;

  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [headerH, setHeaderH] = useState(0);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [highlights, setHighlights] = useState<Record<number, string>>({});
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [noteVerseNum, setNoteVerseNum] = useState<number>(0);
  const [noteDraftText, setNoteDraftText] = useState('');
  const [focusVerse, setFocusVerse] = useState<number | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const selectedVersesRef = useRef<Set<number>>(new Set());
  const popupOpenRef = useRef(false);
  const tabBarWasShown = useRef(false);
  const popupAnim = useSharedValue(0);
  const headerCollapsed = useSharedValue(0);
  const headerCollapsedRef = useRef(false);

  const scrollRef = useRef<ScrollView>(null);
  const lastScrollY = useRef(0);
  const tabBarShown = useRef(true);

  // Swipe-to-navigate
  const swipeX = useSharedValue(0);
  const swipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: swipeX.value }],
  }));

  const popupStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - popupAnim.value) * 220 }],
  }));

  const headerButtonsStyle = useAnimatedStyle(() => ({
    opacity: 1 - headerCollapsed.value,
    transform: [{ translateX: headerCollapsed.value * 14 }],
  }));

  const headerTitleStyle = useAnimatedStyle(() => ({
    fontSize: 20 - headerCollapsed.value * 4,
  }));
  const swipeGesture = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      swipeX.value = e.translationX * 0.3;
    })
    .onEnd((e) => {
      const right = e.translationX > 60 || e.velocityX > 500;
      const left  = e.translationX < -60 || e.velocityX < -500;
      if (right) runOnJS(goChapter)(-1);
      else if (left) runOnJS(goChapter)(1);
      swipeX.value = withTiming(0, { duration: 180 });
    });

  // Restore tab bar and header buttons whenever this screen comes into focus
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'ios') {
      NativeTabBar.setVisible(true, false);
      tabBarShown.current = true;
    }
    headerCollapsedRef.current = false;
    headerCollapsed.value = withTiming(0, { duration: 200 });

    const target = consumeVerseTarget();
    if (target !== null) setFocusVerse(target);

    return () => {
      if (Platform.OS === 'ios') {
        NativeTabBar.setVisible(true, false);
        tabBarShown.current = true;
      }
    };
  }, [headerCollapsed]));

  const [bookPickerVisible, setBookPickerVisible] = useState(false);
  const [translationPickerVisible, setTranslationPickerVisible] = useState(false);
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  const [pickerBook, setPickerBook] = useState<BibleBook | null>(null);

  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const bookMeta = BIBLE_BOOKS.find(b => b.id === bookId);
  const bookName = bookMeta?.name ?? bookId;
  const totalChapters = bookMeta?.chapters ?? 1;

  const load = useCallback(async (bId: string, ch: number, tr: Translation) => {
    if (!hasCachedChapter(bId, ch, tr)) setLoading(true);
    setError(false);
    try {
      const data = await fetchChapter(bId, ch, tr);
      setVerses(data.verses);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    selectedVersesRef.current = new Set();
    popupOpenRef.current = false;
    setSelectedVerses([]);
    setFocusVerse(null);
    setPopupOpen(false);
    popupAnim.value = 0;
    scrollRef.current?.scrollTo({ y: 0, animated: false });

    // Restore persisted highlights for this chapter (read ref to avoid re-running on every highlight change)
    const chapterHighlights = libraryHighlightsRef.current.filter(
      h => h.bookId === bookId && h.chapter === chapter
    );
    const highlightMap: Record<number, string> = {};
    chapterHighlights.forEach(h => { highlightMap[h.verse] = h.color; });
    setHighlights(highlightMap);

    load(bookId, chapter, translation).then(() => {
      if (chapter > 1) fetchChapter(bookId, chapter - 1, translation).catch(() => {});
      if (chapter < totalChapters) fetchChapter(bookId, chapter + 1, translation).catch(() => {});
    });
  }, [bookId, chapter, translation, load, totalChapters]);

  async function executeSearch(query: string) {
    if (!query.trim()) return;
    setSearchLoading(true);
    setSearchError(null);
    setSearchResults([]);
    try {
      const results = await searchVerses(query.trim(), translation);
      setSearchResults(results);
    } catch (e: unknown) {
      setSearchError(e instanceof Error ? e.message : 'Search failed — please try again');
    } finally {
      setSearchLoading(false);
    }
  }

  function closeSearch() {
    setSearchVisible(false);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    setSearchLoading(false);
  }

  function navigateToSearchResult(result: SearchResult) {
    setVerseTarget(result.verse);
    setLastRead({ bookId: result.bookId, chapter: result.chapter });
    closeSearch();
  }

  function goChapter(delta: number) {
    const next = chapter + delta;
    if (next < 1 || next > totalChapters) return;
    setLastRead({ bookId, chapter: next });
  }

  function pickChapter(book: BibleBook, ch: number) {
    setLastRead({ bookId: book.id, chapter: ch });
    setBookPickerVisible(false);
    setPickerBook(null);
  }

  function closeBookPicker() {
    setBookPickerVisible(false);
    setPickerBook(null);
  }

  function showPopup() {
    popupOpenRef.current = true;
    setPopupOpen(true);
    tabBarWasShown.current = tabBarShown.current;
    if (tabBarShown.current && Platform.OS === 'ios') {
      tabBarShown.current = false;
      NativeTabBar.setVisible(false, true);
    }
    popupAnim.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
  }

  function closePopup(restoreTabBar = true) {
    if (!popupOpenRef.current) return;
    popupOpenRef.current = false;
    setPopupOpen(false);
    selectedVersesRef.current = new Set();
    setSelectedVerses([]);
    if (restoreTabBar && tabBarWasShown.current && Platform.OS === 'ios') {
      tabBarShown.current = true;
      NativeTabBar.setVisible(true, true);
    }
    popupAnim.value = withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) });
  }

  function handleVersePress(verseNum: number) {
    if (selectedVersesRef.current.has(verseNum)) {
      // Deselect this verse
      selectedVersesRef.current.delete(verseNum);
      const next = [...selectedVersesRef.current];
      setSelectedVerses(next);
      if (next.length === 0) closePopup();
      return;
    }
    // Add to selection
    selectedVersesRef.current.add(verseNum);
    setSelectedVerses([...selectedVersesRef.current]);
    if (!popupOpenRef.current) showPopup();
  }

  async function copySelectedVerse() {
    const selected = [...selectedVersesRef.current].sort((a, b) => a - b);
    if (selected.length === 0) return;
    const text = selected
      .map(num => {
        const v = verses.find(verse => verse.verse === num);
        return v ? `${v.book_name} ${v.chapter}:${v.verse} — ${v.text.trim()}` : '';
      })
      .filter(Boolean)
      .join('\n');
    await Share.share({ message: text });
    closePopup();
  }

  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastScrollY.current;
    lastScrollY.current = y;

    if (dy > 10 && !headerCollapsedRef.current) {
      headerCollapsedRef.current = true;
      headerCollapsed.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) });
    } else if (dy < -8 && headerCollapsedRef.current && !popupOpenRef.current) {
      headerCollapsedRef.current = false;
      headerCollapsed.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
    }

    if (Platform.OS === 'ios') {
      if (dy > 10 && tabBarShown.current) {
        tabBarShown.current = false;
        NativeTabBar.setVisible(false, true);
      } else if (dy < -8 && !tabBarShown.current && !popupOpenRef.current) {
        tabBarShown.current = true;
        NativeTabBar.setVisible(true, true);
      }
    }
  }

  function onHeaderLayout(e: LayoutChangeEvent) {
    setHeaderH(e.nativeEvent.layout.height);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        onLayout={onHeaderLayout}
        style={[styles.header, { paddingTop: insets.top + 6 }]}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
        <View style={[styles.headerBorder, { backgroundColor: colors.tabBarBorder }]} />

        <View style={styles.headerRow}>
          {/* Left: chapter title + version inline */}
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => { setPickerBook(null); setBookPickerVisible(true); }}
              style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1, flexShrink: 1 })}
            >
              <ReAnimated.Text style={[styles.headerBookName, { color: colors.text }, headerTitleStyle]} numberOfLines={1}>
                {bookName} {chapter}
              </ReAnimated.Text>
            </Pressable>
            <Pressable
              onPress={() => setTranslationPickerVisible(true)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.translationBtn,
                { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.translationBtnText, { color: colors.accent }]}>
                {translation.toUpperCase()}
              </Text>
            </Pressable>
          </View>

          <ReAnimated.View style={[styles.headerButtons, headerButtonsStyle]}>
            <Pressable
              hitSlop={8}
              onPress={() => setSearchVisible(true)}
              style={({ pressed }) => [
                styles.moreBtn,
                { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.55 : 1 },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.accent} />
            </Pressable>

            <Pressable
              hitSlop={8}
              onPress={() => setMoreMenuVisible(true)}
              style={({ pressed }) => [
                styles.moreBtn,
                { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.55 : 1 },
              ]}
            >
              <Ionicons name="ellipsis-horizontal" size={18} color={colors.accent} />
            </Pressable>
          </ReAnimated.View>
        </View>
      </View>

      {/* Verses */}
      <GestureDetector gesture={swipeGesture}>
      <ReAnimated.View style={[{ flex: 1 }, swipeStyle]}>
      {loading ? (
        <View style={[styles.centered, { paddingTop: headerH }]}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : error ? (
        <View style={[styles.centered, { paddingTop: headerH }]}>
          <View style={[styles.errorCard, { backgroundColor: colors.surface }]}>
            <Ionicons name="cloud-offline-outline" size={32} color={colors.textSecondary} />
            <Text style={[styles.errorText, { color: colors.text }]}>Unable to load chapter</Text>
            <Pressable
              onPress={() => load(bookId, chapter, translation)}
              style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}
            >
              <Text style={[styles.retryLabel, { color: colors.accent }]}>Try again</Text>
            </Pressable>
          </View>
        </View>
      ) : focusVerse !== null ? (
        <View style={[styles.passageFocus, { paddingTop: headerH, paddingBottom: insets.bottom + 60 }]}>
          {verses.filter(v => v.verse === focusVerse).map((v) => {
            const isSelected = selectedVerses.includes(v.verse);
            const cleanText = v.text.trim().replace(/\s*\n\s*/g, ' ');
            return (
              <VerseRow
                key={v.verse}
                verse={v}
                cleanText={cleanText}
                isSelected={isSelected}
                highlightColor={highlights[v.verse] ?? null}
                colors={colors}
                onPress={() => handleVersePress(v.verse)}
              />
            );
          })}
          <Pressable
            onPress={() => setFocusVerse(null)}
            style={({ pressed }) => [
              styles.readChapterBtnSmall,
              { borderColor: colors.accent + '55', opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="book-outline" size={13} color={colors.accent} />
            <Text style={[styles.readChapterBtnSmallText, { color: colors.accent }]}>Read full chapter</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.passage, { paddingTop: headerH + 4, paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {verses.map((v) => {
            const isSelected = selectedVerses.includes(v.verse);
            const cleanText = v.text.trim().replace(/\s*\n\s*/g, ' ');
            return (
              <VerseRow
                key={v.verse}
                verse={v}
                cleanText={cleanText}
                isSelected={isSelected}
                highlightColor={highlights[v.verse] ?? null}
                colors={colors}
                onPress={() => handleVersePress(v.verse)}
              />
            );
          })}

          {/* Prev / Next */}
          <View style={[styles.navBar, { borderTopColor: colors.tabBarBorder }]}>
            <Pressable
              onPress={() => goChapter(-1)}
              disabled={chapter <= 1}
              style={({ pressed }) => [styles.navBtn, { opacity: chapter <= 1 ? 0.28 : pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="chevron-back" size={19} color={colors.accent} />
              <Text style={[styles.navBtnLabel, { color: colors.accent }]}>Prev</Text>
            </Pressable>

            <Text style={[styles.navChapter, { color: colors.textSecondary }]}>
              {chapter} / {totalChapters}
            </Text>

            <Pressable
              onPress={() => goChapter(1)}
              disabled={chapter >= totalChapters}
              style={({ pressed }) => [styles.navBtn, { opacity: chapter >= totalChapters ? 0.28 : pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.navBtnLabel, { color: colors.accent }]}>Next</Text>
              <Ionicons name="chevron-forward" size={19} color={colors.accent} />
            </Pressable>
          </View>
        </ScrollView>
      )}
      </ReAnimated.View>
      </GestureDetector>

      {/* ── Verse action popup ── */}
      <ReAnimated.View
        pointerEvents={popupOpen ? 'auto' : 'none'}
        style={[
          styles.versePopup,
          { backgroundColor: colors.surface, paddingBottom: insets.bottom + 16 },
          popupStyle,
        ]}
      >
        {/* Color swatches */}
        <View style={styles.colorRow}>
          {HIGHLIGHT_COLORS.map(color => (
            <Pressable
              key={color}
              onPress={() => {
                const toHighlight = [...selectedVersesRef.current];
                if (toHighlight.length > 0) {
                  const allHaveColor = toHighlight.every(n => highlights[n] === color);
                  setHighlights(prev => {
                    const next = { ...prev };
                    if (allHaveColor) {
                      toHighlight.forEach(n => { delete next[n]; });
                    } else {
                      toHighlight.forEach(n => { next[n] = color; });
                    }
                    return next;
                  });
                  if (allHaveColor) {
                    toHighlight.forEach(n => deleteHighlight(bookId, chapter, n));
                  } else {
                    toHighlight.forEach(n => {
                      const verseText = verses.find(v => v.verse === n)?.text.trim() ?? '';
                      saveHighlight({
                        bookId,
                        bookName: bookMeta?.name ?? bookId,
                        chapter,
                        verse: n,
                        verseText,
                        color,
                        translation,
                      });
                    });
                  }
                }
                closePopup();
              }}
              style={[
                styles.colorDot,
                { backgroundColor: color },
                (selectedVerses.length > 0 && selectedVerses.every(n => highlights[n] === color)) && styles.colorDotActive,
              ]}
            />
          ))}
        </View>

        <View style={[styles.popupDivider, { backgroundColor: colors.tabBarBorder }]} />

        {/* Actions */}
        <View style={styles.popupActions}>
          <Pressable style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="sparkles-outline" size={21} color={colors.accent} />
            <Text style={[styles.popupActionLabel, { color: colors.text }]}>Ask</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              const verseNum = [...selectedVersesRef.current].sort((a, b) => a - b)[0];
              if (!verseNum) return;
              const existing = libraryNotes.find(
                n => n.bookId === bookId && n.chapter === chapter && n.verse === verseNum
              );
              setNoteVerseNum(verseNum);
              setNoteDraftText(existing?.noteText ?? '');
              closePopup(false);
              setNoteModalVisible(true);
            }}
            style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="pencil-outline" size={21} color={colors.accent} />
            <Text style={[styles.popupActionLabel, { color: colors.text }]}>Note</Text>
          </Pressable>
          <Pressable
            onPress={copySelectedVerse}
            style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="share-outline" size={21} color={colors.accent} />
            <Text style={[styles.popupActionLabel, { color: colors.text }]}>Share</Text>
          </Pressable>
        </View>
      </ReAnimated.View>

      {/* ── Search modal ── */}
      <Modal
        visible={searchVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeSearch}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <View style={styles.modalSideBtn} />
            <Text style={[styles.modalTitle, { color: colors.text }]}>Search</Text>
            <Pressable onPress={closeSearch} hitSlop={12} style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}>
              <Text style={[styles.modalDone, { color: colors.accent }]}>Done</Text>
            </Pressable>
          </View>

          {/* Input */}
          <View style={[styles.searchInputRow, { borderBottomColor: colors.tabBarBorder }]}>
            <Ionicons name="search" size={16} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="e.g. verses about anxiety at school"
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={() => executeSearch(searchQuery)}
              returnKeyType="search"
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
                <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>

          {/* Body */}
          {searchLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={[styles.searchHint, { color: colors.textSecondary }]}>Finding verses…</Text>
            </View>
          ) : searchError ? (
            <View style={styles.centered}>
              <Ionicons name="alert-circle-outline" size={32} color={colors.textSecondary} />
              <Text style={[styles.errorText, { color: colors.text }]}>{searchError}</Text>
              <Pressable
                onPress={() => executeSearch(searchQuery)}
                style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}
              >
                <Text style={[styles.retryLabel, { color: colors.accent }]}>Try again</Text>
              </Pressable>
            </View>
          ) : searchResults.length > 0 ? (
            <FlatList
              data={searchResults}
              keyExtractor={(item) => `${item.bookId}-${item.chapter}-${item.verse}`}
              contentContainerStyle={styles.searchResultsList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => navigateToSearchResult(item)}
                  style={({ pressed }) => [
                    styles.searchResultCard,
                    { backgroundColor: colors.surface, opacity: pressed ? 0.75 : 1 },
                  ]}
                >
                  <View style={styles.searchResultHeader}>
                    <Text style={[styles.searchResultRef, { color: colors.accent }]}>
                      {item.bookName} {item.chapter}:{item.verse}
                    </Text>
                    <Ionicons name="chevron-forward" size={13} color={colors.textSecondary} />
                  </View>
                  <Text style={[styles.searchResultText, { color: colors.text }]} numberOfLines={4}>
                    {item.text}
                  </Text>
                  <Text style={[styles.searchResultNote, { color: colors.textSecondary }]}>
                    {item.relevanceNote}
                  </Text>
                </Pressable>
              )}
            />
          ) : (
            <View style={styles.centered}>
              <Ionicons name="book-outline" size={38} color={colors.accentSubtle} />
              <Text style={[styles.searchHint, { color: colors.textSecondary }]}>
                Search across the whole Bible by topic, theme, or situation
              </Text>
            </View>
          )}
        </View>
      </Modal>

      {/* ── Book picker modal ── */}
      <Modal
        visible={bookPickerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeBookPicker}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          {/* Modal header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            {pickerBook ? (
              <Pressable onPress={() => setPickerBook(null)} hitSlop={12} style={styles.modalSideBtn}>
                <Ionicons name="chevron-back" size={19} color={colors.accent} />
                <Text style={[styles.modalSideBtnLabel, { color: colors.accent }]}>Books</Text>
              </Pressable>
            ) : (
              <View style={styles.modalSideBtn} />
            )}

            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {pickerBook ? pickerBook.name : 'Choose Book'}
            </Text>

            <Pressable onPress={closeBookPicker} hitSlop={12} style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}>
              <Text style={[styles.modalDone, { color: colors.accent }]}>Done</Text>
            </Pressable>
          </View>

          {pickerBook ? (
            // Chapter grid
            <FlatList
              data={Array.from({ length: pickerBook.chapters }, (_, i) => i + 1)}
              keyExtractor={(item) => String(item)}
              numColumns={6}
              contentContainerStyle={styles.chapterGrid}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isCurrent = pickerBook.id === bookId && item === chapter;
                return (
                  <Pressable
                    onPress={() => pickChapter(pickerBook, item)}
                    style={({ pressed }) => [
                      styles.chapterCell,
                      {
                        backgroundColor: isCurrent ? colors.accentSubtle : colors.surface,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.chapterCellText, { color: isCurrent ? colors.accent : colors.text }]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              }}
            />
          ) : (
            // Book list
            <SectionList
              sections={BOOK_SECTIONS}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.bookList}
              showsVerticalScrollIndicator={false}
              stickySectionHeadersEnabled={false}
              renderSectionHeader={({ section }) => (
                <Text style={[styles.bookSectionLabel, { color: colors.textSecondary, backgroundColor: colors.background }]}>
                  {section.title}
                </Text>
              )}
              renderItem={({ item, index, section }) => {
                const isLast = index === section.data.length - 1;
                const isCurrent = item.id === bookId;
                return (
                  <Pressable
                    onPress={() => setPickerBook(item)}
                    style={({ pressed }) => [
                      styles.bookRow,
                      {
                        backgroundColor: isCurrent ? colors.accentSubtle : colors.surface,
                        opacity: pressed ? 0.7 : 1,
                      },
                      index === 0 && styles.bookRowFirst,
                      isLast && styles.bookRowLast,
                    ]}
                  >
                    <Text style={[styles.bookRowName, { color: isCurrent ? colors.accent : colors.text }]}>
                      {item.name}
                    </Text>
                    <View style={styles.bookRowRight}>
                      <Text style={[styles.bookRowChapters, { color: colors.textSecondary }]}>
                        {item.chapters} ch
                      </Text>
                      <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
                    </View>
                  </Pressable>
                );
              }}
              ItemSeparatorComponent={() => (
                <View style={[styles.separator, { backgroundColor: colors.background }]} />
              )}
            />
          )}
        </View>
      </Modal>

      {/* ── More menu ── */}
      <Modal
        visible={moreMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreMenuVisible(false)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMoreMenuVisible(false)}>
          <Pressable
            onPress={() => {}}
            style={[styles.moreMenuContainer, { top: headerH - 4, right: 14 }]}
          >
            <BlurView
              intensity={80}
              tint={scheme === 'dark' ? 'systemMaterialDark' : 'systemMaterialLight'}
              style={styles.moreMenuBlur}
            >
              <Pressable
                onPress={() => setMoreMenuVisible(false)}
                style={({ pressed }) => [styles.moreMenuItem, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="sparkles-outline" size={17} color={colors.accent} />
                <Text style={[styles.moreMenuItemText, { color: colors.text }]}>Ask about chapter</Text>
              </Pressable>
            </BlurView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Note modal ── */}
      <Modal
        visible={noteModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setNoteModalVisible(false);
          if (tabBarWasShown.current && Platform.OS === 'ios') {
            tabBarShown.current = true;
            NativeTabBar.setVisible(true, true);
          }
        }}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <Pressable
              onPress={() => {
                setNoteModalVisible(false);
                if (tabBarWasShown.current && Platform.OS === 'ios') {
                  tabBarShown.current = true;
                  NativeTabBar.setVisible(true, true);
                }
              }}
              hitSlop={12}
              style={styles.modalSideBtn}
            >
              <Text style={[styles.modalDone, { color: colors.textSecondary, fontWeight: '400' }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {bookName} {chapter}:{noteVerseNum}
            </Text>
            <Pressable
              onPress={() => {
                if (noteDraftText.trim()) {
                  const verseText = verses.find(v => v.verse === noteVerseNum)?.text.trim() ?? '';
                  saveNote({
                    bookId,
                    bookName,
                    chapter,
                    verse: noteVerseNum,
                    verseText,
                    noteText: noteDraftText.trim(),
                    translation,
                  });
                }
                setNoteModalVisible(false);
                if (tabBarWasShown.current && Platform.OS === 'ios') {
                  tabBarShown.current = true;
                  NativeTabBar.setVisible(true, true);
                }
              }}
              hitSlop={12}
              style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}
            >
              <Text style={[styles.modalDone, { color: colors.accent }]}>Save</Text>
            </Pressable>
          </View>

          {/* Verse preview */}
          <View style={[styles.noteVersePreview, { borderBottomColor: colors.tabBarBorder }]}>
            <Text style={[styles.noteVerseText, { color: colors.textSecondary }]} numberOfLines={3}>
              {verses.find(v => v.verse === noteVerseNum)?.text.trim()}
            </Text>
          </View>

          {/* Note input */}
          <TextInput
            style={[styles.noteInput, { color: colors.text }]}
            placeholder="Write your note…"
            placeholderTextColor={colors.textSecondary}
            value={noteDraftText}
            onChangeText={setNoteDraftText}
            multiline
            autoFocus
            textAlignVertical="top"
          />
        </View>
      </Modal>

      {/* ── Translation picker modal ── */}
      <Modal
        visible={translationPickerVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setTranslationPickerVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setTranslationPickerVisible(false)}>
          <View style={[styles.translationSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.translationSheetTitle, { color: colors.textSecondary }]}>
              BIBLE VERSION
            </Text>
            {TRANSLATIONS.map(({ label, value }) => {
              const active = translation === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => { setTranslation(value); setTranslationPickerVisible(false); }}
                  style={({ pressed }) => [styles.translationRow, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Text style={[styles.translationRowLabel, { color: active ? colors.accent : colors.text }]}>
                    {label}
                  </Text>
                  {active && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // ── Header ──
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingBottom: 12,
  },
  headerBorder: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 12,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBookName: {
    fontSize: 20,
    fontFamily: 'SourceSerif4_600SemiBold',
    letterSpacing: -0.3,
  },
  translationBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  translationBtnText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moreBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreMenuContainer: {
    position: 'absolute',
    borderRadius: 14,
    overflow: 'hidden',
    minWidth: 210,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  moreMenuBlur: {
    overflow: 'hidden',
    borderRadius: 14,
  },
  moreMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  moreMenuItemText: {
    fontSize: 15,
    fontWeight: '500',
  },

  // ── Verse popup ──
  versePopup: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 14,
    zIndex: 30,
  },
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 14,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  colorDotActive: {
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  popupDivider: {
    height: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  popupActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  popupAction: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 20,
    paddingVertical: 2,
  },
  popupActionLabel: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.1,
  },

  // ── Passage ──
  passage: {
    paddingHorizontal: 22,
  },
  verseBlock: {
    fontSize: 20,
    lineHeight: 32,
    fontFamily: 'SourceSerif4_400Regular',
    marginBottom: 10,
  },
  verseNumber: {
    fontSize: 11,
    fontFamily: 'SourceSerif4_600SemiBold',
    lineHeight: 32,
  },

  // ── Centered states ──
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

  // ── Single-verse focus mode ──
  passageFocus: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },

  // ── Read full chapter button (minimal pill) ──
  readChapterBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 28,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  readChapterBtnSmallText: {
    fontSize: 13,
    fontWeight: '500',
  },

  // ── Nav bar ──
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  navBtnLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  navChapter: {
    fontSize: 13,
    fontWeight: '400',
  },

  // ── Modal shared ──
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalSideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 70,
  },
  modalSideBtnLabel: {
    fontSize: 15,
    fontWeight: '400',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  modalDone: {
    fontSize: 15,
    fontWeight: '600',
  },

  // ── Book list in modal ──
  bookList: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  bookSectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginTop: 20,
    marginBottom: 8,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  bookRowFirst: {
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  bookRowLast: {
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
  },
  bookRowName: {
    fontSize: 16,
    fontWeight: '400',
  },
  bookRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bookRowChapters: {
    fontSize: 13,
  },
  separator: {
    height: 1,
  },

  // ── Chapter grid in modal ──
  chapterGrid: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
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
    elevation: 1,
  },
  chapterCellText: {
    fontSize: 15,
    fontWeight: '500',
  },

  // ── Translation picker ──
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  translationSheet: {
    width: '100%',
    borderRadius: 20,
    paddingTop: 20,
    paddingBottom: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  translationSheetTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  translationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  translationRowLabel: {
    fontSize: 16,
    fontWeight: '500',
  },

  // ── Note modal ──
  noteVersePreview: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  noteVerseText: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
    fontStyle: 'italic',
  },
  noteInput: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    fontSize: 16,
    lineHeight: 26,
    fontFamily: 'SourceSerif4_400Regular',
  },

  // ── Search modal ──
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'SourceSerif4_400Regular',
    paddingVertical: 4,
  },
  searchResultsList: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 12,
  },
  searchResultCard: {
    borderRadius: 14,
    padding: 16,
    gap: 6,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchResultRef: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  searchResultText: {
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'SourceSerif4_400Regular',
  },
  searchResultNote: {
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 17,
    marginTop: 2,
  },
  searchHint: {
    fontSize: 15,
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 22,
    marginTop: 12,
  },
});
