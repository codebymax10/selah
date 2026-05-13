import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  SectionList,
  Pressable,
  Modal,
  TextInput,
  StyleSheet,
  useColorScheme,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { OLD_TESTAMENT, NEW_TESTAMENT } from '@/constants/BibleBooks';
import { useLibrary } from '@/lib/useLibrary';
import type { SavedHighlight, SavedNote } from '@/lib/useLibrary';
import { useLastRead } from '@/lib/useLastRead';

type ScopeFilter = 'all' | 'book' | 'collection';
type TypeFilter = 'all' | 'highlight' | 'note';
type SortOrder = 'newest' | 'oldest' | 'canonical';

const BOOK_SECTIONS = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

const BOOK_ORDER = [...OLD_TESTAMENT, ...NEW_TESTAMENT].map(b => b.id);

type LibraryItem =
  | ({ kind: 'highlight' } & SavedHighlight)
  | ({ kind: 'note' } & SavedNote);

export default function LibraryScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [, setLastRead] = useLastRead();

  const { highlights, notes, saveNote, deleteNote } = useLibrary();

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [bookFilter, setBookFilter] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const [bookPickerVisible, setBookPickerVisible] = useState(false);
  const [sortPickerVisible, setSortPickerVisible] = useState(false);

  const [editNote, setEditNote] = useState<SavedNote | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [headerH, setHeaderH] = useState(130);

  const items = useMemo<LibraryItem[]>(() => {
    const allHighlights: LibraryItem[] = highlights.map(h => ({ kind: 'highlight', ...h }));
    const allNotes: LibraryItem[] = notes.map(n => ({ kind: 'note', ...n }));

    let combined = [...allHighlights, ...allNotes];

    if (typeFilter === 'highlight') combined = combined.filter(i => i.kind === 'highlight');
    else if (typeFilter === 'note') combined = combined.filter(i => i.kind === 'note');

    if (scopeFilter === 'book' && bookFilter) {
      combined = combined.filter(i => i.bookId === bookFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      combined = combined.filter(i => {
        const text = i.kind === 'note' ? `${i.noteText} ${i.verseText}` : i.verseText;
        const ref = `${i.bookName} ${i.chapter}:${i.verse}`;
        return text.toLowerCase().includes(q) || ref.toLowerCase().includes(q);
      });
    }

    if (sortOrder === 'newest') combined.sort((a, b) => b.savedAt - a.savedAt);
    else if (sortOrder === 'oldest') combined.sort((a, b) => a.savedAt - b.savedAt);
    else {
      combined.sort((a, b) => {
        const ai = BOOK_ORDER.indexOf(a.bookId);
        const bi = BOOK_ORDER.indexOf(b.bookId);
        if (ai !== bi) return ai - bi;
        if (a.chapter !== b.chapter) return a.chapter - b.chapter;
        return a.verse - b.verse;
      });
    }

    return combined;
  }, [highlights, notes, typeFilter, scopeFilter, bookFilter, searchQuery, sortOrder]);

  const bookFilterName = bookFilter
    ? [...OLD_TESTAMENT, ...NEW_TESTAMENT].find(b => b.id === bookFilter)?.name ?? bookFilter
    : null;

  const sortLabel: Record<SortOrder, string> = {
    newest: 'Newest',
    oldest: 'Oldest',
    canonical: 'Bible order',
  };

  function openItem(item: LibraryItem) {
    setLastRead({ bookId: item.bookId, chapter: item.chapter });
    router.navigate('/(tabs)/bible');
  }

  function openEditNote(note: SavedNote) {
    setEditNote(note);
    setEditDraft(note.noteText);
  }

  function saveEditNote() {
    if (!editNote) return;
    if (editDraft.trim()) {
      saveNote({
        bookId: editNote.bookId,
        bookName: editNote.bookName,
        chapter: editNote.chapter,
        verse: editNote.verse,
        verseText: editNote.verseText,
        noteText: editDraft.trim(),
        translation: editNote.translation,
      });
    }
    setEditNote(null);
  }

  function renderItem({ item }: { item: LibraryItem }) {
    const ref = `${item.bookName} ${item.chapter}:${item.verse}`;
    if (item.kind === 'highlight') {
      return (
        <Pressable
          onPress={() => openItem(item)}
          style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, opacity: pressed ? 0.75 : 1 }]}
        >
          <View style={[styles.colorBar, { backgroundColor: item.color }]} />
          <View style={styles.rowBody}>
            <Text style={[styles.rowRef, { color: colors.accent }]}>{ref}</Text>
            <Text style={[styles.rowText, { color: colors.text }]} numberOfLines={2}>
              {item.verseText}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
        </Pressable>
      );
    }
    return (
      <Pressable
        onPress={() => openEditNote(item)}
        style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, opacity: pressed ? 0.75 : 1 }]}
      >
        <View style={styles.noteIcon}>
          <Ionicons name="pencil" size={15} color={colors.accent} />
        </View>
        <View style={styles.rowBody}>
          <Text style={[styles.rowRef, { color: colors.accent }]}>{ref}</Text>
          <Text style={[styles.rowText, { color: colors.text }]} numberOfLines={2}>
            {item.noteText}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        onLayout={(e: LayoutChangeEvent) => setHeaderH(e.nativeEvent.layout.height)}
        style={[styles.header, { paddingTop: insets.top + 6 }]}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
        <View style={[styles.headerBorder, { backgroundColor: colors.tabBarBorder }]} />

        {/* Title row */}
        <View style={styles.titleRow}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Library</Text>
          <Pressable
            onPress={() => setSortPickerVisible(true)}
            hitSlop={8}
            style={[styles.sortBtn, { backgroundColor: colors.accentSubtle }]}
          >
            <Ionicons name="swap-vertical-outline" size={15} color={colors.accent} />
          </Pressable>
        </View>

        {/* Search bar */}
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Ionicons name="search" size={15} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search highlights and notes…"
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>

        {/* Row 1 — scope */}
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => { setScopeFilter('all'); setBookFilter(null); }}
            style={[styles.chip, { backgroundColor: scopeFilter === 'all' ? colors.accent : colors.accentSubtle }]}
          >
            <Text style={[styles.chipText, { color: scopeFilter === 'all' ? '#fff' : colors.accent }]}>All</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (scopeFilter === 'book' && bookFilter) {
                setScopeFilter('all');
                setBookFilter(null);
              } else {
                setScopeFilter('book');
                setBookPickerVisible(true);
              }
            }}
            style={[styles.chip, { backgroundColor: scopeFilter === 'book' ? colors.accent : colors.accentSubtle }]}
          >
            <Text style={[styles.chipText, { color: scopeFilter === 'book' ? '#fff' : colors.accent }]}>
              {scopeFilter === 'book' && bookFilterName ? bookFilterName : 'By Book'}
            </Text>
            {scopeFilter === 'book' && bookFilter && (
              <Pressable
                onPress={(e) => { e.stopPropagation(); setScopeFilter('all'); setBookFilter(null); }}
                hitSlop={8}
                style={{ marginLeft: 4 }}
              >
                <Ionicons name="close" size={11} color="#fff" />
              </Pressable>
            )}
          </Pressable>

          <Pressable
            style={[styles.chip, { backgroundColor: colors.accentSubtle, opacity: 0.5 }]}
          >
            <Text style={[styles.chipText, { color: colors.accent }]}>By Collection</Text>
          </Pressable>
        </View>

        {/* Row 2 — type */}
        <View style={[styles.filterRow, { marginTop: 6 }]}>
          {(['highlight', 'note'] as Exclude<TypeFilter, 'all'>[]).map(t => {
            const active = typeFilter === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTypeFilter(active ? 'all' : t)}
                style={[styles.chip, { backgroundColor: active ? colors.accent : colors.accentSubtle }]}
              >
                <Ionicons
                  name={t === 'highlight' ? 'color-fill-outline' : 'pencil-outline'}
                  size={12}
                  color={active ? '#fff' : colors.accent}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.chipText, { color: active ? '#fff' : colors.accent }]}>
                  {t === 'highlight' ? 'Highlights' : 'Notes'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* List */}
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: headerH + 12, paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        renderItem={renderItem}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.background }]} />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="albums-outline" size={44} color={colors.accentSubtle} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing here yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Highlights and notes from your reading will appear here.
            </Text>
          </View>
        }
      />

      {/* Book picker modal */}
      <Modal
        visible={bookPickerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setBookPickerVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <View style={styles.modalSideBtn} />
            <Text style={[styles.modalTitle, { color: colors.text }]}>Filter by Book</Text>
            <Pressable onPress={() => setBookPickerVisible(false)} hitSlop={12} style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}>
              <Text style={[styles.modalDone, { color: colors.accent }]}>Done</Text>
            </Pressable>
          </View>
          {bookFilter && (
            <Pressable
              onPress={() => { setBookFilter(null); setBookPickerVisible(false); }}
              style={[styles.clearFilterRow, { borderBottomColor: colors.tabBarBorder }]}
            >
              <Ionicons name="close-circle-outline" size={17} color={colors.accent} />
              <Text style={[styles.clearFilterText, { color: colors.accent }]}>Clear filter</Text>
            </Pressable>
          )}
          <SectionList
            sections={BOOK_SECTIONS}
            keyExtractor={item => item.id}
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
              const isActive = item.id === bookFilter;
              return (
                <Pressable
                  onPress={() => { setBookFilter(item.id); setBookPickerVisible(false); }}
                  style={({ pressed }) => [
                    styles.bookRow,
                    {
                      backgroundColor: isActive ? colors.accentSubtle : colors.surface,
                      opacity: pressed ? 0.7 : 1,
                    },
                    index === 0 && styles.bookRowFirst,
                    isLast && styles.bookRowLast,
                  ]}
                >
                  <Text style={[styles.bookRowName, { color: isActive ? colors.accent : colors.text }]}>
                    {item.name}
                  </Text>
                  {isActive && <Ionicons name="checkmark" size={17} color={colors.accent} />}
                </Pressable>
              );
            }}
            ItemSeparatorComponent={() => (
              <View style={[styles.separator, { backgroundColor: colors.background }]} />
            )}
          />
        </View>
      </Modal>

      {/* Sort picker modal */}
      <Modal
        visible={sortPickerVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setSortPickerVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setSortPickerVisible(false)}>
          <View style={[styles.sortSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sortSheetTitle, { color: colors.textSecondary }]}>SORT BY</Text>
            {(['newest', 'oldest', 'canonical'] as SortOrder[]).map(s => (
              <Pressable
                key={s}
                onPress={() => { setSortOrder(s); setSortPickerVisible(false); }}
                style={({ pressed }) => [styles.sortRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.sortRowLabel, { color: sortOrder === s ? colors.accent : colors.text }]}>
                  {sortLabel[s]}
                </Text>
                {sortOrder === s && <Ionicons name="checkmark" size={18} color={colors.accent} />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Edit note modal */}
      <Modal
        visible={editNote !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditNote(null)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <Pressable onPress={() => setEditNote(null)} hitSlop={12} style={styles.modalSideBtn}>
              <Text style={[styles.modalDone, { color: colors.textSecondary, fontWeight: '400' }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {editNote ? `${editNote.bookName} ${editNote.chapter}:${editNote.verse}` : ''}
            </Text>
            <Pressable onPress={saveEditNote} hitSlop={12} style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}>
              <Text style={[styles.modalDone, { color: colors.accent }]}>Save</Text>
            </Pressable>
          </View>

          {editNote && (
            <View style={[styles.noteVersePreview, { borderBottomColor: colors.tabBarBorder }]}>
              <Text style={[styles.noteVerseText, { color: colors.textSecondary }]} numberOfLines={3}>
                {editNote.verseText}
              </Text>
            </View>
          )}

          <TextInput
            style={[styles.noteInput, { color: colors.text }]}
            placeholder="Write your note…"
            placeholderTextColor={colors.textSecondary}
            value={editDraft}
            onChangeText={setEditDraft}
            multiline
            autoFocus
            textAlignVertical="top"
          />

          {editNote && (
            <Pressable
              onPress={() => { deleteNote(editNote.id); setEditNote(null); }}
              style={[styles.deleteBtn, { borderTopColor: colors.tabBarBorder }]}
            >
              <Ionicons name="trash-outline" size={17} color="#D4929A" />
              <Text style={styles.deleteBtnText}>Delete note</Text>
            </Pressable>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  // Header
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingBottom: 14,
  },
  headerBorder: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'SourceSerif4_600SemiBold',
    letterSpacing: -0.3,
  },
  sortBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'SourceSerif4_400Regular',
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.1,
  },

  // List
  listContent: {
    paddingHorizontal: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 13,
    paddingRight: 14,
    gap: 12,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  colorBar: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
    marginLeft: 14,
    minHeight: 36,
  },
  noteIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 14,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowRef: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  rowText: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'SourceSerif4_400Regular',
  },
  separator: {
    height: 6,
  },

  // Empty state
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingTop: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'SourceSerif4_600SemiBold',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },

  // Modals shared
  modalContainer: { flex: 1 },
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

  // Book picker
  clearFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  clearFilterText: {
    fontSize: 15,
    fontWeight: '500',
  },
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
  bookRowFirst: { borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  bookRowLast: { borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  bookRowName: { fontSize: 16, fontWeight: '400' },

  // Sort picker
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  sortSheet: {
    width: '100%',
    borderRadius: 20,
    paddingTop: 20,
    paddingBottom: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  sortSheetTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  sortRowLabel: { fontSize: 16, fontWeight: '500' },

  // Note edit modal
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
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#D4929A',
  },
});
