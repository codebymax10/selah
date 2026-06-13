import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  SectionList,
  Pressable,
  Modal,
  TextInput,
  Alert,
  StyleSheet,
  useColorScheme,
  type LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { OLD_TESTAMENT, NEW_TESTAMENT } from '@/constants/BibleBooks';
import { useLibrary } from '@/lib/useLibrary';
import type { SavedHighlight, SavedInsight, SavedNote, SavedReflection } from '@/lib/useLibrary';
import { useLastRead } from '@/lib/useLastRead';
import { setVerseTarget } from '@/lib/verseTarget';
import { useJourney } from '@/lib/useJourney';
import { completedCount, currentDayIndex, type Journey } from '@/lib/journey/types';

const JOURNEY_COLOR = '#C4834A';

type ScopeFilter = 'all' | 'book' | 'collection';
type TypeFilter = 'all' | 'highlight' | 'note' | 'reflection' | 'insight';
type SortOrder = 'newest' | 'oldest' | 'canonical';

const BOOK_SECTIONS_DATA = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

const BOOK_ORDER = [...OLD_TESTAMENT, ...NEW_TESTAMENT].map(b => b.id);
const NOTE_COLOR = '#87A082'; // sage green for notes
const REFLECTION_COLOR = '#A89EC2';
const INSIGHT_COLOR = '#5E8FA3';

type LibraryItem =
  | ({ kind: 'highlight' } & SavedHighlight)
  | ({ kind: 'note' } & SavedNote)
  | ({ kind: 'reflection' } & SavedReflection)
  | ({ kind: 'insight' } & SavedInsight);

type Section = { title: string; data: LibraryItem[] };

function itemColor(item: LibraryItem): string {
  if (item.kind === 'highlight') return item.color;
  if (item.kind === 'reflection') return REFLECTION_COLOR;
  if (item.kind === 'insight') return INSIGHT_COLOR;
  return NOTE_COLOR;
}

function itemBookIdForSort(item: LibraryItem): string {
  return item.kind === 'insight' ? item.passages[0]?.bookId ?? '' : item.bookId;
}

function itemChapterForSort(item: LibraryItem): number {
  return item.kind === 'insight' ? item.passages[0]?.chapter ?? 0 : item.chapter;
}

function itemVerseForSort(item: LibraryItem): number {
  if (item.kind === 'insight') return item.passages[0]?.verse ?? 0;
  return item.kind === 'reflection' ? 0 : item.verse;
}

function getTimeGroup(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  if (d.toDateString() === now.toDateString()) return 'TODAY';
  const diff = Date.now() - ts;
  if (diff < 7 * 86400000) return 'THIS WEEK';
  if (diff < 30 * 86400000) return 'THIS MONTH';
  return 'EARLIER';
}

const TIME_GROUP_ORDER = ['TODAY', 'THIS WEEK', 'THIS MONTH', 'EARLIER'];

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  const d = new Date(ts);
  if (diff < 7 * 86400000) return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function LibraryScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [, setLastRead] = useLastRead();

  const {
    highlights,
    notes,
    reflections,
    insights,
    saveNote,
    deleteHighlight,
    deleteNote,
    updateReflection,
    deleteReflection,
    deleteInsight,
    refresh,
  } = useLibrary();

  const { active: activeJourney, history: journeyHistory } = useJourney();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [bookFilter, setBookFilter] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const [bookPickerVisible, setBookPickerVisible] = useState(false);
  const [sortPickerVisible, setSortPickerVisible] = useState(false);

  const [editNote, setEditNote] = useState<SavedNote | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editReflection, setEditReflection] = useState<SavedReflection | null>(null);
  const [editReflectionAnswers, setEditReflectionAnswers] = useState<string[]>([]);
  const [viewInsight, setViewInsight] = useState<SavedInsight | null>(null);
  const [headerH, setHeaderH] = useState(200);

  const sections = useMemo<Section[]>(() => {
    const allHighlights: LibraryItem[] = highlights.map(h => ({ kind: 'highlight', ...h }));
    const allNotes: LibraryItem[] = notes.map(n => ({ kind: 'note', ...n }));
    const allReflections: LibraryItem[] = reflections.map(r => ({ kind: 'reflection', ...r }));
    const allInsights: LibraryItem[] = insights.map(i => ({ kind: 'insight', ...i }));

    let combined = [...allHighlights, ...allNotes, ...allReflections, ...allInsights];

    if (typeFilter === 'highlight') combined = combined.filter(i => i.kind === 'highlight');
    else if (typeFilter === 'note') combined = combined.filter(i => i.kind === 'note');
    else if (typeFilter === 'reflection') combined = combined.filter(i => i.kind === 'reflection');
    else if (typeFilter === 'insight') combined = combined.filter(i => i.kind === 'insight');

    if (scopeFilter === 'book' && bookFilter) {
      combined = combined.filter(i => itemBookIdForSort(i) === bookFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      combined = combined.filter(i => {
        const text = i.kind === 'note'
          ? `${i.noteText} ${i.verseText}`
          : i.kind === 'reflection'
            ? `${i.questions.join(' ')} ${i.answers.join(' ')} ${i.chapterText}`
            : i.kind === 'insight'
              ? `${i.question} ${i.answer} ${i.passages.map(p => `${p.bookName} ${p.chapter}:${p.verse} ${p.text} ${p.relevanceNote}`).join(' ')}`
              : i.verseText;
        const firstPassage = i.kind === 'insight' ? i.passages[0] : null;
        const ref = i.kind === 'reflection'
          ? `${i.bookName} ${i.chapter}`
          : i.kind === 'insight'
            ? firstPassage ? `${firstPassage.bookName} ${firstPassage.chapter}:${firstPassage.verse}` : 'Insight'
            : `${i.bookName} ${i.chapter}:${i.verse}`;
        return text.toLowerCase().includes(q) || ref.toLowerCase().includes(q);
      });
    }

    if (sortOrder === 'canonical') {
      combined.sort((a, b) => {
        const ai = BOOK_ORDER.indexOf(itemBookIdForSort(a));
        const bi = BOOK_ORDER.indexOf(itemBookIdForSort(b));
        if (ai !== bi) return ai - bi;
        const ac = itemChapterForSort(a);
        const bc = itemChapterForSort(b);
        if (ac !== bc) return ac - bc;
        return itemVerseForSort(a) - itemVerseForSort(b);
      });
      return combined.length > 0 ? [{ title: 'ALL', data: combined }] : [];
    }

    if (sortOrder === 'oldest') combined.sort((a, b) => a.savedAt - b.savedAt);
    else combined.sort((a, b) => b.savedAt - a.savedAt);

    // Group by time
    const groups: Record<string, LibraryItem[]> = {};
    for (const item of combined) {
      const g = getTimeGroup(item.savedAt);
      if (!groups[g]) groups[g] = [];
      groups[g].push(item);
    }

    return TIME_GROUP_ORDER
      .filter(g => groups[g]?.length)
      .map(g => ({ title: g, data: groups[g] }));
  }, [highlights, notes, reflections, insights, typeFilter, scopeFilter, bookFilter, searchQuery, sortOrder]);

  const bookFilterName = bookFilter
    ? [...OLD_TESTAMENT, ...NEW_TESTAMENT].find(b => b.id === bookFilter)?.name ?? bookFilter
    : null;

  const sortLabel: Record<SortOrder, string> = {
    newest: 'Newest first',
    oldest: 'Oldest first',
    canonical: 'Bible order',
  };

  function openItem(item: LibraryItem) {
    if (item.kind === 'insight') {
      setViewInsight(item);
      return;
    }
    if (item.kind === 'reflection') {
      openEditReflection(item);
      return;
    }
    setVerseTarget(item.verse, item.kind === 'highlight' ? item.verseEnd : undefined);
    setLastRead({ bookId: item.bookId, chapter: item.chapter });
    router.navigate('/(tabs)/bible');
  }

  function openInsightPassage(passage: SavedInsight['passages'][number]) {
    setVerseTarget(passage.verse);
    setLastRead({ bookId: passage.bookId, chapter: passage.chapter });
    setViewInsight(null);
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

  function openEditReflection(reflection: SavedReflection) {
    setEditReflection(reflection);
    setEditReflectionAnswers(reflection.answers);
  }

  function saveEditReflection() {
    if (!editReflection) return;
    updateReflection(editReflection.id, editReflectionAnswers.map(answer => answer.trim()));
    setEditReflection(null);
  }

  function updateEditReflectionAnswer(index: number, text: string) {
    setEditReflectionAnswers(prev => {
      const next = [...prev];
      next[index] = text;
      return next;
    });
  }

  function deleteItem(item: LibraryItem) {
    const labels: Record<LibraryItem['kind'], string> = {
      highlight: 'highlight',
      note: 'note',
      reflection: 'reflection',
      insight: 'insight',
    };
    Alert.alert(
      `Delete ${labels[item.kind]}?`,
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (item.kind === 'highlight') {
              deleteHighlight(item.bookId, item.chapter, item.verse, item.translation);
            } else if (item.kind === 'note') {
              deleteNote(item.id);
            } else if (item.kind === 'reflection') {
              deleteReflection(item.id);
            } else {
              deleteInsight(item.id);
            }
          },
        },
      ],
    );
  }

  function renderItem({ item }: { item: LibraryItem }) {
    const firstPassage = item.kind === 'insight' ? item.passages[0] : null;
    const ref = item.kind === 'reflection'
      ? `${item.bookName} ${item.chapter}`
      : item.kind === 'insight'
        ? firstPassage ? `${firstPassage.bookName} ${firstPassage.chapter}:${firstPassage.verse}` : 'Insight'
        : item.kind === 'highlight' && item.verseEnd && item.verseEnd > item.verse
          ? `${item.bookName} ${item.chapter}:${item.verse}-${item.verseEnd}`
          : `${item.bookName} ${item.chapter}:${item.verse}`;
    const color = itemColor(item);
    const isNote = item.kind === 'note';
    const isReflection = item.kind === 'reflection';
    const isInsight = item.kind === 'insight';
    const verseText = isReflection || isInsight ? '' : item.verseText.trim().replace(/\s*\n\s*/g, ' ');
    const firstAnsweredIndex = isReflection ? item.answers.findIndex(answer => answer.trim()) : -1;
    const reflectionPreview = isReflection && firstAnsweredIndex >= 0
      ? {
          question: item.questions[firstAnsweredIndex] ?? 'Reflection',
          answer: item.answers[firstAnsweredIndex],
        }
      : null;

    return (
      <Pressable
        onPress={() => item.kind === 'note' ? openEditNote(item) : openItem(item)}
        onLongPress={() => deleteItem(item)}
        delayLongPress={400}
        style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, opacity: pressed ? 0.78 : 1 }]}
      >
        <View style={[styles.cardBorder, { backgroundColor: color }]} />
        <View style={styles.cardBody}>
          {/* Ref row */}
          <View style={styles.cardRefRow}>
            <Text style={[styles.cardRef, { color }]}>{ref}</Text>
          {isInsight ? (
            <View style={[styles.noteTag, { backgroundColor: INSIGHT_COLOR + '20' }]}>
              <Ionicons name="bookmark-outline" size={10} color={INSIGHT_COLOR} />
              <Text style={[styles.noteTagText, { color: INSIGHT_COLOR }]}>Insight</Text>
            </View>
          ) : isReflection ? (
              <View style={[styles.noteTag, { backgroundColor: REFLECTION_COLOR + '20' }]}>
                <Ionicons name="heart-outline" size={10} color={REFLECTION_COLOR} />
                <Text style={[styles.noteTagText, { color: REFLECTION_COLOR }]}>Reflection</Text>
              </View>
            ) : isNote ? (
              <View style={[styles.noteTag, { backgroundColor: NOTE_COLOR + '20' }]}>
                <Ionicons name="pencil-outline" size={10} color={NOTE_COLOR} />
                <Text style={[styles.noteTagText, { color: NOTE_COLOR }]}>Note</Text>
              </View>
            ) : (
              <View style={[styles.noteTag, { backgroundColor: color + '20' }]}>
                <Ionicons name="color-fill-outline" size={10} color={color} />
                <Text style={[styles.noteTagText, { color }]}>Highlight</Text>
              </View>
            )}
          </View>

          {isInsight ? (
            <>
              <View style={styles.cardNoteRow}>
                <Ionicons name="search-outline" size={11} color={colors.textSecondary} style={{ marginTop: 3 }} />
                <Text style={[styles.cardNoteBody, { color: colors.textSecondary }]} numberOfLines={2}>
                  {(item as SavedInsight).question}
                </Text>
              </View>
              <Text style={[styles.cardText, { color: colors.text }]} numberOfLines={3}>
                {(item as SavedInsight).answer}
              </Text>
            </>
          ) : isReflection ? (
            <>
              <View style={styles.cardNoteRow}>
                <Ionicons name="chatbubble-ellipses-outline" size={11} color={colors.textSecondary} style={{ marginTop: 3 }} />
                <Text style={[styles.cardNoteBody, { color: colors.textSecondary }]} numberOfLines={2}>
                  {reflectionPreview?.question ?? 'Personal reflection'}
                </Text>
              </View>
              <Text style={[styles.cardText, { color: colors.text }]} numberOfLines={3}>
                {reflectionPreview?.answer ?? 'No answer saved'}
              </Text>
            </>
          ) : isNote ? (
            <>
              <Text style={[styles.cardText, styles.cardScriptureText, { color: colors.text }]} numberOfLines={3}>
                {'"'}{verseText}{'"'}
              </Text>
              <View style={styles.cardNoteRow}>
                <Ionicons name="pencil-outline" size={11} color={colors.textSecondary} style={{ marginTop: 2 }} />
                <Text style={[styles.cardNoteBody, { color: colors.textSecondary }]} numberOfLines={2}>
                  {(item as SavedNote).noteText}
                </Text>
              </View>
            </>
          ) : (
            <Text style={[styles.cardText, styles.cardScriptureText, { color: colors.text }]}>
              {'"'}{verseText}{'"'}
            </Text>
          )}

          <Text style={[styles.cardTime, { color: colors.textSecondary }]}>
            {formatRelativeTime(item.savedAt)}
          </Text>
        </View>
      </Pressable>
    );
  }

  const totalItems = sections.reduce((sum, s) => sum + s.data.length, 0);

  function renderJourneyCard(j: Journey, isActive: boolean) {
    const total = j.days.length;
    const done = completedCount(j);
    const progress = total > 0 ? done / total : 0;
    return (
      <Pressable
        key={j.id}
        disabled={!isActive}
        onPress={() => isActive && router.push(`/journey/${currentDayIndex(j)}`)}
        style={({ pressed }) => [styles.journeyCard, { backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 }]}
      >
        <View style={[styles.cardBorder, { backgroundColor: JOURNEY_COLOR }]} />
        <View style={styles.journeyBody}>
          <View style={styles.journeyTopRow}>
            <Text style={[styles.journeyKicker, { color: JOURNEY_COLOR }]}>
              {isActive ? `DAY ${currentDayIndex(j) + 1} OF ${total}` : `COMPLETED · ${total} DAYS`}
            </Text>
            {isActive ? (
              <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
            ) : (
              <Ionicons name="checkmark-circle" size={15} color={JOURNEY_COLOR} />
            )}
          </View>
          <Text style={[styles.journeyTitle, { color: colors.text }]} numberOfLines={2}>{j.title}</Text>
          <Text style={[styles.journeySubtitle, { color: colors.textSecondary }]} numberOfLines={2}>{j.subtitle}</Text>
          <View style={[styles.journeyTrack, { backgroundColor: colors.accentSubtle }]}>
            <View style={[styles.journeyTrackFill, { backgroundColor: JOURNEY_COLOR, width: `${Math.max(progress * 100, 2)}%` }]} />
          </View>
        </View>
      </Pressable>
    );
  }

  const journeysHeader =
    activeJourney || journeyHistory.length > 0 ? (
      <View style={styles.journeysWrap}>
        <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary, marginBottom: 10 }]}>JOURNEYS</Text>
        {activeJourney && renderJourneyCard(activeJourney, true)}
        {journeyHistory.map(j => renderJourneyCard(j, false))}
      </View>
    ) : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Sticky header */}
      <View
        onLayout={(e: LayoutChangeEvent) => setHeaderH(e.nativeEvent.layout.height)}
        style={[styles.header, { paddingTop: insets.top + 4 }]}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
        <View style={[styles.headerBorder, { backgroundColor: colors.tabBarBorder }]} />

        {/* Title */}
        <View style={styles.titleRow}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Library</Text>
          <Pressable
            onPress={() => setSortPickerVisible(true)}
            hitSlop={8}
            style={[styles.sortBtn, { backgroundColor: colors.accentSubtle }]}
          >
            <Ionicons name="swap-vertical-outline" size={16} color={colors.accent} />
          </Pressable>
        </View>

        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Ionicons name="search" size={15} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search library..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>

        {/* View By */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>View by</Text>
        <View style={styles.filterRow}>
          {([
            { key: 'all', label: 'All' },
            { key: 'book', label: bookFilterName && scopeFilter === 'book' ? bookFilterName : 'By Book' },
            { key: 'collection', label: 'By Collection', disabled: true },
          ] as { key: ScopeFilter; label: string; disabled?: boolean }[]).map(opt => {
            const active = scopeFilter === opt.key;
            return (
              <Pressable
                key={opt.key}
                disabled={opt.disabled}
                onPress={() => {
                  if (opt.disabled) return;
                  if (opt.key === 'book') {
                    if (active && bookFilter) { setScopeFilter('all'); setBookFilter(null); }
                    else { setScopeFilter('book'); setBookPickerVisible(true); }
                  } else {
                    setScopeFilter(opt.key);
                    setBookFilter(null);
                  }
                }}
                style={[
                  styles.scopeChip,
                  active
                    ? { backgroundColor: colors.accent }
                    : { backgroundColor: colors.accentSubtle, opacity: opt.disabled ? 0.45 : 1 },
                ]}
              >
                <Text style={[styles.scopeChipText, { color: active ? '#fff' : colors.text }]}>
                  {opt.label}
                </Text>
                {active && opt.key === 'book' && bookFilter && (
                  <Pressable
                    onPress={(e) => { e.stopPropagation(); setScopeFilter('all'); setBookFilter(null); }}
                    hitSlop={8}
                    style={{ marginLeft: 5 }}
                  >
                    <Ionicons name="close" size={12} color="#fff" />
                  </Pressable>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Filter By Type */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: 12 }]}>Filter by type</Text>
        <View style={styles.typeFilterWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.typeFilterRow}
          >
            {([
              { key: 'all',        label: 'All',         icon: 'apps-outline',       color: colors.accent },
              { key: 'highlight',  label: 'Highlights',  icon: 'color-fill-outline', color: colors.accent },
              { key: 'note',       label: 'Notes',       icon: 'pencil-outline',     color: NOTE_COLOR },
              { key: 'reflection', label: 'Reflections', icon: 'heart-outline',      color: REFLECTION_COLOR },
              { key: 'insight',    label: 'Insights',    icon: 'bookmark-outline',   color: INSIGHT_COLOR },
            ] as { key: string; label: string; icon: string; color: string }[]).map(opt => {
              const active = typeFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    setTypeFilter(active && opt.key !== 'all' ? 'all' : opt.key as TypeFilter);
                  }}
                  style={[
                    styles.typeChip,
                    active
                      ? { backgroundColor: opt.color + '22', borderColor: opt.color }
                      : { backgroundColor: 'transparent', borderColor: colors.tabBarBorder },
                  ]}
                >
                  <Ionicons
                    name={opt.icon as never}
                    size={13}
                    color={active ? opt.color : colors.textSecondary}
                  />
                  <Text style={[styles.typeChipText, { color: active ? opt.color : colors.textSecondary }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <LinearGradient
            colors={[colors.background + '00', colors.background]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.typeFilterFade}
            pointerEvents="none"
          />
        </View>
      </View>

      {/* List */}
      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: headerH + 8, paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={journeysHeader}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary }]}>
              {section.title}
            </Text>
            <Text style={[styles.sectionHeaderCount, { color: colors.textSecondary }]}>
              {section.data.length} {section.data.length === 1 ? 'item' : 'items'}
            </Text>
          </View>
        )}
        renderItem={renderItem}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.background }]} />
        )}
        SectionSeparatorComponent={() => <View style={{ height: 4 }} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="albums-outline" size={44} color={colors.accentSubtle} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {totalItems === 0 && !searchQuery ? 'Nothing saved yet' : 'No results'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {totalItems === 0 && !searchQuery
                ? 'Highlights, notes, reflections, and insights from your study will appear here.'
                : 'Try adjusting your search or filters.'}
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
              onPress={() => { setScopeFilter('all'); setBookFilter(null); setBookPickerVisible(false); }}
              style={[styles.clearFilterRow, { borderBottomColor: colors.tabBarBorder }]}
            >
              <Ionicons name="close-circle-outline" size={17} color={colors.accent} />
              <Text style={[styles.clearFilterText, { color: colors.accent }]}>Clear filter</Text>
            </Pressable>
          )}
          <SectionList
            sections={BOOK_SECTIONS_DATA}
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

      {/* Sort modal */}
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
              <Text style={[styles.noteVerseText, { color: colors.textSecondary }]}>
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

      {/* Edit reflection modal */}
      <Modal
        visible={editReflection !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditReflection(null)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <Pressable onPress={() => setEditReflection(null)} hitSlop={12} style={styles.modalSideBtn}>
              <Text style={[styles.modalDone, { color: colors.textSecondary, fontWeight: '400' }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {editReflection ? `${editReflection.bookName} ${editReflection.chapter}` : ''}
            </Text>
            <Pressable onPress={saveEditReflection} hitSlop={12} style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}>
              <Text style={[styles.modalDone, { color: colors.accent }]}>Save</Text>
            </Pressable>
          </View>

          {editReflection && (
            <ScrollView
              contentContainerStyle={styles.reflectionEditBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.reflectionEditKicker, { color: REFLECTION_COLOR }]}>
                REFLECTION · {editReflection.translation.toUpperCase()}
              </Text>
              {editReflection.questions.map((question, index) => (
                <View key={`${question}-${index}`} style={styles.reflectionEditItem}>
                  <Text style={[styles.reflectionEditQuestion, { color: colors.text }]}>
                    {question}
                  </Text>
                  <TextInput
                    style={[
                      styles.reflectionEditInput,
                      {
                        color: colors.text,
                        backgroundColor: colors.surface,
                        borderColor: colors.tabBarBorder,
                      },
                    ]}
                    placeholder="Write your response..."
                    placeholderTextColor={colors.textSecondary}
                    value={editReflectionAnswers[index] ?? ''}
                    onChangeText={(text) => updateEditReflectionAnswer(index, text)}
                    multiline
                    textAlignVertical="top"
                  />
                </View>
              ))}
            </ScrollView>
          )}

          {editReflection && (
            <Pressable
              onPress={() => { deleteReflection(editReflection.id); setEditReflection(null); }}
              style={[styles.deleteBtn, { borderTopColor: colors.tabBarBorder }]}
            >
              <Ionicons name="trash-outline" size={17} color="#D4929A" />
              <Text style={styles.deleteBtnText}>Delete reflection</Text>
            </Pressable>
          )}
        </View>
      </Modal>

      {/* Insight modal */}
      <Modal
        visible={viewInsight !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setViewInsight(null)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <View style={styles.modalSideBtn} />
            <Text style={[styles.modalTitle, { color: colors.text }]}>Saved Insight</Text>
            <Pressable onPress={() => setViewInsight(null)} hitSlop={12} style={[styles.modalSideBtn, { justifyContent: 'flex-end' }]}>
              <Text style={[styles.modalDone, { color: colors.accent }]}>Done</Text>
            </Pressable>
          </View>

          {viewInsight && (
            <ScrollView
              contentContainerStyle={styles.insightBody}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.insightKicker, { color: INSIGHT_COLOR }]}>
                INSIGHT · {viewInsight.translation.toUpperCase()}
              </Text>
              <Text style={[styles.insightQuestion, { color: colors.text }]}>
                {viewInsight.question}
              </Text>
              <Text style={[styles.insightAnswer, { color: colors.text }]}>
                {viewInsight.answer}
              </Text>

              <Text style={[styles.insightSectionLabel, { color: colors.textSecondary }]}>Passages</Text>
              {viewInsight.passages.map(passage => (
                <View
                  key={`${passage.bookId}-${passage.chapter}-${passage.verse}`}
                  style={[styles.insightPassageCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}
                >
                  <View style={styles.insightPassageHeader}>
                    <Text style={[styles.insightPassageRef, { color: colors.accent }]}>
                      {passage.bookName} {passage.chapter}:{passage.verse}
                    </Text>
                    <Pressable
                      onPress={() => openInsightPassage(passage)}
                      hitSlop={8}
                      style={({ pressed }) => [styles.insightReadBtn, { opacity: pressed ? 0.62 : 1 }]}
                    >
                      <Ionicons name="book-outline" size={13} color={colors.accent} />
                      <Text style={[styles.insightReadText, { color: colors.accent }]}>Read</Text>
                    </Pressable>
                  </View>
                  <Text style={[styles.insightPassageText, { color: colors.text }]}>
                    {'"'}{passage.text}{'"'}
                  </Text>
                  <Text style={[styles.insightPassageNote, { color: colors.textSecondary }]}>
                    {passage.relevanceNote}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}

          {viewInsight && (
            <Pressable
              onPress={() => { deleteInsight(viewInsight.id); setViewInsight(null); }}
              style={[styles.deleteBtn, { borderTopColor: colors.tabBarBorder }]}
            >
              <Ionicons name="trash-outline" size={17} color="#D4929A" />
              <Text style={styles.deleteBtnText}>Delete insight</Text>
            </Pressable>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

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
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'SourceSerif4_600SemiBold',
    letterSpacing: -0.3,
  },
  sortBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'SourceSerif4_400Regular',
    paddingVertical: 0,
  },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 18,
    marginBottom: 8,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 7,
  },
  typeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 7,
  },

  // View By chips — filled style
  scopeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  scopeChipText: {
    fontSize: 14,
    fontWeight: '600',
  },

  typeFilterWrap: {
    position: 'relative',
  },
  typeFilterFade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 48,
  },

  // Filter By Type chips — outlined style
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // List
  listContent: {
    paddingHorizontal: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionHeaderTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  sectionHeaderCount: {
    fontSize: 12,
    fontWeight: '400',
  },

  card: {
    flexDirection: 'row',
    borderRadius: 14,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },

  // Journeys rail (list header)
  journeysWrap: {
    paddingBottom: 4,
  },
  journeyCard: {
    flexDirection: 'row',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 8,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  journeyBody: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 13,
    gap: 6,
  },
  journeyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  journeyKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  journeyTitle: {
    fontSize: 17,
    fontFamily: 'SourceSerif4_600SemiBold',
    letterSpacing: -0.2,
  },
  journeySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'SourceSerif4_400Regular',
  },
  journeyTrack: {
    height: 3,
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  journeyTrackFill: {
    height: 3,
    borderRadius: 2,
  },
  cardBorder: {
    width: 4,
    alignSelf: 'stretch',
  },
  cardBody: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 11,
    gap: 4,
  },
  cardRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardRef: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  noteTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  noteTagText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  cardText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  cardScriptureText: {
    fontFamily: 'SourceSerif4_400Regular',
  },
  cardNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
  },
  cardNoteBody: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400',
  },
  cardTime: {
    fontSize: 12,
    fontWeight: '400',
    textAlign: 'right',
    marginTop: 2,
  },
  separator: {
    height: 8,
  },

  // Empty
  empty: {
    alignItems: 'center',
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

  // Modals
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
  reflectionEditBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 18,
  },
  reflectionEditKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  reflectionEditItem: {
    gap: 10,
  },
  reflectionEditQuestion: {
    fontSize: 18,
    lineHeight: 25,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  reflectionEditInput: {
    minHeight: 120,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
  },
  insightBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 12,
  },
  insightKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  insightQuestion: {
    fontSize: 20,
    lineHeight: 27,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  insightAnswer: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
  },
  insightSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginTop: 8,
    textTransform: 'uppercase',
  },
  insightPassageCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
  insightPassageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  insightPassageRef: {
    fontSize: 13,
    fontWeight: '800',
  },
  insightReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  insightReadText: {
    fontSize: 12,
    fontWeight: '700',
  },
  insightPassageText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  insightPassageNote: {
    fontSize: 13,
    lineHeight: 19,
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
