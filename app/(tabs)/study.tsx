import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  SectionList,
  Pressable,
  Modal,
  Keyboard,
  TextInput,
  Alert,
  Platform,
  StyleSheet,
  useColorScheme,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeInsets } from '@/lib/useSafeInsets';
import ReAnimated, { useAnimatedRef, useSharedValue } from 'react-native-reanimated';
import { useModalKeyboardLift, useModalKeyboardPad, usePinScrollToEnd } from '@/lib/keyboardPad';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import WrapText from '@/components/WrapText';
import { Colors } from '@/constants/Colors';
import { OLD_TESTAMENT, NEW_TESTAMENT, isTranslation } from '@/constants/BibleBooks';
import { useLibrary } from '@/lib/useLibrary';
import type { SavedHighlight, SavedInsight, SavedNote, SavedReflection } from '@/lib/useLibrary';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import ExplanationSheet from '@/components/ExplanationSheet';
import type { BibleChatMessage } from '@/lib/bibleExplain';
import { useLastRead } from '@/lib/useLastRead';
import { useTranslation } from '@/lib/useTranslation';
import { setVerseTarget } from '@/lib/verseTarget';
import { setAskTarget } from '@/lib/askTarget';
import { NativeTabBar } from '@/modules/liquid-glass';
import { track } from '@/lib/analytics';
import { formatNoteVerseSelection, noteVerseNumbers } from '@/lib/noteVerseSelection';

type TypeFilter = 'all' | 'highlight' | 'note' | 'reflection' | 'insight' | 'explanation';
type SortOrder = 'newest' | 'oldest' | 'canonical';

const BOOK_SECTIONS_DATA = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

const BOOK_ORDER = [...OLD_TESTAMENT, ...NEW_TESTAMENT].map(b => b.id);
const NOTE_COLOR = '#87A082'; // sage green for notes
const REFLECTION_COLOR = '#A89EC2';
const INSIGHT_COLOR = '#5E8FA3';
const EXPLANATION_COLOR = '#B9945A'; // warm bronze for reader explanations

type LibraryItem =
  | ({ kind: 'highlight' } & SavedHighlight)
  | ({ kind: 'note' } & SavedNote)
  | ({ kind: 'reflection' } & SavedReflection)
  | ({ kind: 'insight' } & SavedInsight);

type Section = { title: string; data: LibraryItem[] };

// Explanations (saved from the reader's Explain sheet) share the SavedInsight
// record but are their own Library category, split on `source`.
function isExplanation(item: SavedInsight): boolean {
  return item.source === 'explain';
}

function itemColor(item: LibraryItem): string {
  if (item.kind === 'highlight') return item.color;
  if (item.kind === 'reflection') return REFLECTION_COLOR;
  if (item.kind === 'insight') return isExplanation(item) ? EXPLANATION_COLOR : INSIGHT_COLOR;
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

// Readers often type Ask questions without punctuation — the insight card
// presents them with a closing "?" so the line reads as the question it is.
function asQuestion(text: string): string {
  return `${text.trim().replace(/[.!?]+$/, '')}?`;
}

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
  const insets = useSafeInsets();
  // Android ignores presentationStyle="pageSheet" — modals render full-screen
  // edge-to-edge, so their content must clear the status bar/camera itself.
  const modalTopInset = Platform.OS === 'android' ? { paddingTop: insets.top } : null;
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
    saveInsight,
    deleteInsight,
    updateInsightChat,
    refresh,
  } = useLibrary();
  const { profile } = useOnboardingProfile();
  const readerName = profile?.name?.trim().split(' ')[0] || null;
  const [translation] = useTranslation();

  // A top-level tab always shows the tab bar when focused, so a full-screen route
  // that hid it (journeys, sign-in) can never leave it stuck hidden on Library.
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    refresh();
  }, [refresh]));

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [bookFilter, setBookFilter] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const [bookPickerVisible, setBookPickerVisible] = useState(false);
  const [sortPickerVisible, setSortPickerVisible] = useState(false);

  const [editNote, setEditNote] = useState<SavedNote | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editReflection, setEditReflection] = useState<SavedReflection | null>(null);
  const [editReflectionAnswers, setEditReflectionAnswers] = useState<string[]>([]);

  // Android keyboard pad for the edit-note and edit-reflection modals (see
  // lib/keyboardPad — inside an RN Modal only the keyboardDidShow fallback
  // works). The note modal pins its scroll to the end (the writing card is the
  // last content), gated on being open so the Library search keyboard never
  // triggers it. The reflection modal instead scrolls the focused answer into
  // view — it has several inputs, so pin-to-end would jump to the wrong one.
  const { padStyle: modalKeyboardPad } = useModalKeyboardPad();
  const {
    liftStyle: noteKeyboardLift,
    keyboardHeight: noteKeyboardHeight,
    onViewportLayout: onNoteViewportLayout,
    onContentSizeChange: onNoteContentSizeChange,
  } = useModalKeyboardLift();
  const noteScrollRef = useAnimatedRef<ReAnimated.ScrollView>();
  const notePinEnabled = useSharedValue(false);
  useEffect(() => {
    notePinEnabled.value = editNote !== null;
  }, [editNote, notePinEnabled]);
  usePinScrollToEnd(noteKeyboardHeight, noteScrollRef, notePinEnabled);
  const reflectionScrollRef = useRef<ScrollView>(null);
  const reflectionItemYsRef = useRef<number[]>([]);
  const focusedReflectionRef = useRef<number | null>(null);
  const scrollReflectionAnswerIntoView = useCallback(() => {
    const index = focusedReflectionRef.current;
    if (index === null) return;
    const y = reflectionItemYsRef.current[index];
    if (y === undefined) return;
    reflectionScrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = Keyboard.addListener('keyboardDidShow', scrollReflectionAnswerIntoView);
    return () => subscription.remove();
  }, [scrollReflectionAnswerIntoView]);
  const [viewExplanation, setViewExplanation] = useState<SavedInsight | null>(null);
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
    else if (typeFilter === 'insight') combined = combined.filter(i => i.kind === 'insight' && !isExplanation(i));
    else if (typeFilter === 'explanation') combined = combined.filter(i => i.kind === 'insight' && isExplanation(i));

    if (bookFilter) {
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
              : i.verseText ?? '';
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
  }, [highlights, notes, reflections, insights, typeFilter, bookFilter, searchQuery, sortOrder]);

  const bookFilterName = bookFilter
    ? [...OLD_TESTAMENT, ...NEW_TESTAMENT].find(b => b.id === bookFilter)?.name ?? bookFilter
    : null;

  const sortLabel: Record<SortOrder, string> = {
    newest: 'Newest first',
    oldest: 'Oldest first',
    canonical: 'Bible order',
  };

  function openItem(item: LibraryItem) {
    track('saved_item_opened', {
      kind: item.kind === 'insight' ? (isExplanation(item) ? 'explanation' : 'insight') : item.kind,
    });
    if (item.kind === 'insight') {
      // Explanations reopen in the same sheet the reader saw in the Bible tab;
      // Ask insights reopen in the Ask tab as their answered question.
      if (isExplanation(item)) {
        viewExplanationChatRef.current = item.chat ?? [];
        setViewExplanation(item);
      } else {
        setAskTarget(item);
        router.navigate('/(tabs)/ask');
      }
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

  function openEditNote(note: SavedNote) {
    track('saved_item_opened', { kind: 'note' });
    setEditNote(note);
    setEditDraft(note.noteText);
  }

  // Same contract as the reader's note modal: ✓ commits the draft, and clearing
  // the text out is how a note gets deleted from inside the sheet.
  function saveEditNote() {
    if (!editNote) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (editDraft.trim()) {
      saveNote({
        bookId: editNote.bookId,
        bookName: editNote.bookName,
        chapter: editNote.chapter,
        verse: editNote.verse,
        verseEnd: editNote.verseEnd,
        verseNumbers: editNote.verseNumbers,
        verseText: editNote.verseText,
        noteText: editDraft.trim(),
        translation: editNote.translation,
      });
    } else {
      deleteNote(editNote.id);
    }
    setEditNote(null);
  }

  // Just opening a note leaves it unchanged, so ✓ stays disabled until the text
  // actually differs from what was saved (mirrors the reader).
  const editNoteDirty = editNote !== null && editDraft.trim() !== editNote.noteText;
  const editNoteVerses = editNote ? noteVerseNumbers(editNote) : [];

  function openEditReflection(reflection: SavedReflection) {
    setEditReflection(reflection);
    setEditReflectionAnswers(reflection.answers);
  }

  function saveEditReflection() {
    if (!editReflection) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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

  // Bookmark toggle inside the reopened explanation sheet: unsaving deletes the
  // record; tapping again re-saves it (new id, same question+answer identity).
  const viewExplanationSaved = viewExplanation
    ? insights.some(i => i.question === viewExplanation.question && i.answer === viewExplanation.answer)
    : false;

  // Latest Ask-anything transcript for the open sheet — seeded from the saved
  // item, refreshed by onChatUpdate, and carried along on a re-save.
  const viewExplanationChatRef = useRef<BibleChatMessage[]>([]);

  function handleViewExplanationChatUpdate(messages: BibleChatMessage[]) {
    viewExplanationChatRef.current = messages;
    if (!viewExplanation) return;
    const existing = insights.find(
      i => i.question === viewExplanation.question && i.answer === viewExplanation.answer,
    );
    if (existing) updateInsightChat(existing.id, messages);
  }

  function toggleViewExplanationSaved() {
    if (!viewExplanation) return;
    const existing = insights.find(
      i => i.question === viewExplanation.question && i.answer === viewExplanation.answer,
    );
    if (existing) {
      Haptics.selectionAsync();
      deleteInsight(existing.id);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    saveInsight({
      question: viewExplanation.question,
      answer: viewExplanation.answer,
      passages: viewExplanation.passages,
      translation: viewExplanation.translation,
      source: 'explain',
      chat: viewExplanationChatRef.current.length > 0 ? viewExplanationChatRef.current : undefined,
    });
  }

  function deleteItem(item: LibraryItem) {
    // Reached by long-pressing a card — a firmer impact confirms the gesture landed.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const labels: Record<LibraryItem['kind'], string> = {
      highlight: 'highlight',
      note: 'note',
      reflection: 'reflection',
      insight: 'insight',
    };
    const label = item.kind === 'insight' && isExplanation(item) ? 'explanation' : labels[item.kind];
    Alert.alert(
      `Delete ${label}?`,
      // Ask insights are bookmarks, independent of Ask's own history — make the
      // scope explicit so this doesn't read as deleting the question itself.
      item.kind === 'insight' && !isExplanation(item)
        ? 'This cannot be undone. Recent questions in Ask are kept separately.'
        : 'This cannot be undone.',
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
    const noteVerses = item.kind === 'note' ? noteVerseNumbers(item) : [];
    const ref = item.kind === 'reflection'
      ? `${item.bookName} ${item.chapter}`
      : item.kind === 'insight'
        // An explanation's question IS its exact reference ("Romans 2",
        // "Philippians 4:10, 13") — deriving from passages[0] would mislabel a
        // chapter explanation as its opening verse ("Romans 2:1").
        ? isExplanation(item)
          ? item.question
          : firstPassage ? `${firstPassage.bookName} ${firstPassage.chapter}:${firstPassage.verse}` : 'Insight'
        : item.kind === 'note'
          ? `${item.bookName} ${item.chapter}:${formatNoteVerseSelection(noteVerses)}`
        : item.verseEnd && item.verseEnd > item.verse
          ? `${item.bookName} ${item.chapter}:${item.verse}-${item.verseEnd}`
          : `${item.bookName} ${item.chapter}:${item.verse}`;
    const color = itemColor(item);
    const isNote = item.kind === 'note';
    const isReflection = item.kind === 'reflection';
    const isInsight = item.kind === 'insight';
    const isExplain = item.kind === 'insight' && isExplanation(item);
    // A malformed synced record can arrive without verseText; renderItem must
    // not let one bad row take down the whole Library list.
    const verseText = isReflection || isInsight ? '' : (item.verseText ?? '').trim().replace(/\s*\n\s*/g, ' ');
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
            {/* Saved text is a snapshot of its translation; the tag appears only
                when that differs from the app's current one, so an all-ESV
                library in ESV mode stays unlabeled. */}
            {!!item.translation && item.translation.toLowerCase() !== translation.toLowerCase() && (
              <Text style={[styles.cardTranslation, { color: colors.textSecondary }]}>
                {item.translation.toUpperCase()}
              </Text>
            )}
          {isInsight ? (
            <View style={[styles.noteTag, { backgroundColor: (isExplain ? EXPLANATION_COLOR : INSIGHT_COLOR) + '20' }]}>
              <Ionicons name={isExplain ? 'book-outline' : 'bookmark-outline'} size={10} color={isExplain ? EXPLANATION_COLOR : INSIGHT_COLOR} />
              <Text style={[styles.noteTagText, { color: isExplain ? EXPLANATION_COLOR : INSIGHT_COLOR }]}>
                {isExplain ? 'Explanation' : 'Insight'}
              </Text>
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
              {/* The question leads as the card's title; the answer follows as
                  quiet subtext. An explanation's question IS the reference
                  already shown in the ref row, so it keeps the answer as the
                  main text instead. */}
              {!isExplain && (
                <WrapText
                  text={asQuestion((item as SavedInsight).question)}
                  style={[styles.cardText, { color: colors.text }]}
                  maxLines={3}
                  ellipsis
                />
              )}
              <WrapText
                text={(item as SavedInsight).answer}
                style={isExplain
                  ? [styles.cardText, { color: colors.text }]
                  : [styles.cardSubText, { color: colors.textSecondary }]}
                maxLines={isExplain ? 3 : 2}
                ellipsis
              />
            </>
          ) : isReflection ? (
            <>
              <View style={styles.cardNoteRow}>
                <Ionicons name="chatbubble-ellipses-outline" size={11} color={colors.textSecondary} style={{ marginTop: 3 }} />
                <Text style={[styles.cardNoteBody, { color: colors.textSecondary }]} numberOfLines={2}>
                  {reflectionPreview?.question ?? 'Personal reflection'}
                </Text>
              </View>
              <WrapText
                text={reflectionPreview?.answer ?? 'No answer saved'}
                style={[styles.cardText, { color: colors.text }]}
                maxLines={3}
                ellipsis
              />
            </>
          ) : isNote ? (
            <>
              <WrapText
                text={`"${verseText}"`}
                style={[styles.cardText, styles.cardScriptureText, { color: colors.text }]}
                maxLines={3}
                ellipsis
              />
              <Text style={[styles.cardNoteBody, { color: colors.textSecondary }]} numberOfLines={2}>
                {(item as SavedNote).noteText}
              </Text>
            </>
          ) : (
            // A multi-verse highlight can run long — cap the card at roughly
            // two full verses and let the "…" say there's more.
            <WrapText
              text={`"${verseText}"`}
              style={[styles.cardText, styles.cardScriptureText, { color: colors.text }]}
              maxLines={7}
              ellipsis
            />
          )}

          <Text style={[styles.cardTime, { color: colors.textSecondary }]}>
            {formatRelativeTime(item.savedAt)}
          </Text>
        </View>
      </Pressable>
    );
  }

  const totalItems = sections.reduce((sum, s) => sum + s.data.length, 0);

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
            style={[styles.sortBtn, { backgroundColor: bookFilter ? colors.accent : colors.accentSubtle }]}
          >
            <Ionicons name="options-outline" size={16} color={bookFilter ? '#fff' : colors.accent} />
          </Pressable>
        </View>

        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
          <Ionicons name="search" size={15} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search library..."
            placeholderTextColor={colors.textSecondary}
            selectionColor={colors.accent}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>

        {/* Filter By Type */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Filter by type</Text>
        {/* No edge fade here on purpose: the next chip hanging half-cut at the
            screen edge IS the scroll affordance — a fade washes it out and the
            row reads as complete. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeFilterRow}
        >
          {([
              { key: 'all',        label: 'All',         icon: 'apps-outline',       color: colors.accent },
              { key: 'highlight',  label: 'Highlights',  icon: 'color-fill-outline', color: colors.accent },
              { key: 'note',       label: 'Notes',       icon: 'create-outline',     color: NOTE_COLOR },
              // Reflections chip hidden while the reflection feature is disabled;
              // restore here to bring it back:
              // { key: 'reflection', label: 'Reflections', icon: 'heart-outline',   color: REFLECTION_COLOR },
              { key: 'insight',    label: 'Insights',    icon: 'bookmark-outline',   color: INSIGHT_COLOR },
              { key: 'explanation', label: 'Explanations', icon: 'book-outline',     color: EXPLANATION_COLOR },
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
        <View style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <View style={styles.pickerIconBtn} />
            <Text
              style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]}
              numberOfLines={1}
            >
              Choose Book
            </Text>
            <Pressable
              onPress={() => setBookPickerVisible(false)}
              hitSlop={10}
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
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
                  onPress={() => { Haptics.selectionAsync(); setBookFilter(item.id); setBookPickerVisible(false); }}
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
                  {isActive
                    ? <Ionicons name="checkmark" size={16} color={colors.accent} />
                    : <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />}
                </Pressable>
              );
            }}
            ItemSeparatorComponent={() => (
              <View style={[styles.bookSeparator, { backgroundColor: colors.background }]} />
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
            <Text style={[styles.sortSheetTitle, { color: colors.textSecondary }]}>VIEW</Text>
            <Pressable
              onPress={() => { setSortPickerVisible(false); setBookPickerVisible(true); }}
              style={({ pressed }) => [styles.sortRow, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.sortRowLeft}>
                <Ionicons name="book-outline" size={18} color={bookFilter ? colors.accent : colors.text} />
                <Text style={[styles.sortRowLabel, { color: bookFilter ? colors.accent : colors.text }]} numberOfLines={1}>
                  {bookFilter ? bookFilterName : 'By Book'}
                </Text>
              </View>
              {bookFilter ? (
                <Pressable onPress={(e) => { e.stopPropagation(); setBookFilter(null); }} hitSlop={10}>
                  <Ionicons name="close-circle" size={19} color={colors.accent} />
                </Pressable>
              ) : (
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              )}
            </Pressable>

            <View style={[styles.sortDivider, { backgroundColor: colors.tabBarBorder }]} />

            <Text style={[styles.sortSheetTitle, { color: colors.textSecondary }]}>SORT BY</Text>
            {(['newest', 'oldest', 'canonical'] as SortOrder[]).map(s => (
              <Pressable
                key={s}
                onPress={() => { if (sortOrder !== s) Haptics.selectionAsync(); setSortOrder(s); setSortPickerVisible(false); }}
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
        <View style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <Pressable
              onPress={() => setEditNote(null)}
              hitSlop={10}
              accessibilityLabel="Close"
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="close" size={22} color={colors.accent} />
            </Pressable>
            <Text
              style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]}
              numberOfLines={1}
            >
              {editNote
                ? `${editNote.bookName} ${editNote.chapter}:${formatNoteVerseSelection(editNoteVerses)}`
                : ''}
            </Text>
            <Pressable
              onPress={saveEditNote}
              hitSlop={10}
              disabled={!editNoteDirty}
              style={({ pressed }) => [
                styles.pickerIconBtn,
                { backgroundColor: colors.accentSubtle, opacity: !editNoteDirty ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
            </Pressable>
          </View>

          {/* The body scrolls: a long verse range can outgrow the screen, and
              the writing card must stay reachable below it. */}
          <View style={[styles.noteModalBody, styles.keyboardClip]}>
          <ReAnimated.View style={[styles.noteModalBody, noteKeyboardLift]}>
          <ReAnimated.ScrollView
            ref={noteScrollRef}
            style={styles.noteModalBody}
            contentContainerStyle={styles.noteModalContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            onLayout={onNoteViewportLayout}
            onContentSizeChange={onNoteContentSizeChange}
          >
            {/* Verse */}
            <Text style={[styles.noteSectionLabel, { color: colors.accent }]}>
              {editNoteVerses.length > 1 ? 'Verses' : 'Verse'}
            </Text>
            <WrapText
              text={editNote?.verseText ?? ''}
              style={[styles.noteVerseText, { color: colors.text }]}
            />

            {/* Note input — elevated writing card (the focal object) */}
            <Text style={[styles.noteSectionLabel, { color: colors.accent }]}>Your note</Text>
            <View style={[styles.noteInputCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder, shadowColor: colors.text }]}>
              <TextInput
                style={[styles.noteInput, { color: colors.text }]}
                placeholder="Write your reflection…"
                placeholderTextColor={colors.textSecondary}
                selectionColor={colors.accent}
                value={editDraft}
                onChangeText={setEditDraft}
                multiline
                autoFocus
                textAlignVertical="top"
              />
            </View>
          </ReAnimated.ScrollView>
          </ReAnimated.View>
          </View>
        </View>
      </Modal>

      {/* Edit reflection modal */}
      <Modal
        visible={editReflection !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditReflection(null)}
      >
        <View style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}>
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
            <ReAnimated.View style={[styles.noteModalBody, modalKeyboardPad]}>
            <ScrollView
              ref={reflectionScrollRef}
              contentContainerStyle={styles.reflectionEditBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              automaticallyAdjustKeyboardInsets
            >
              <Text style={[styles.reflectionEditKicker, { color: REFLECTION_COLOR }]}>
                REFLECTION · {editReflection.translation.toUpperCase()}
              </Text>
              {editReflection.questions.map((question, index) => (
                <View
                  key={`${question}-${index}`}
                  style={styles.reflectionEditItem}
                  onLayout={e => { reflectionItemYsRef.current[index] = e.nativeEvent.layout.y; }}
                >
                  <WrapText
                    text={question}
                    style={[styles.reflectionEditQuestion, { color: colors.text }]}
                  />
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
                    selectionColor={colors.accent}
                    value={editReflectionAnswers[index] ?? ''}
                    onChangeText={(text) => updateEditReflectionAnswer(index, text)}
                    onFocus={() => {
                      focusedReflectionRef.current = index;
                      // Returning to a field while the keyboard is already up
                      // fires no keyboardDidShow — scroll straight away.
                      if (Platform.OS === 'android' && Keyboard.isVisible()) {
                        scrollReflectionAnswerIntoView();
                      }
                    }}
                    onBlur={() => {
                      if (focusedReflectionRef.current === index) focusedReflectionRef.current = null;
                    }}
                    multiline
                    textAlignVertical="top"
                  />
                </View>
              ))}
            </ScrollView>
            </ReAnimated.View>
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


      {/* ── Saved explanation — the same sheet the Bible reader shows ── */}
      <ExplanationSheet
        visible={viewExplanation !== null}
        onClose={() => setViewExplanation(null)}
        colors={colors}
        kind={viewExplanation?.question.includes(':') ? 'verse' : 'chapter'}
        reference={viewExplanation?.question ?? ''}
        preview={
          viewExplanation
            ? viewExplanation.question.includes(':') && viewExplanation.passages.length > 1
              ? `${viewExplanation.passages.length} verses selected`
              : viewExplanation.passages[0]?.text ?? ''
            : ''
        }
        reading={viewExplanation?.answer ?? ''}
        saved={viewExplanationSaved}
        onToggleSave={toggleViewExplanationSaved}
        passageText={viewExplanation?.passages.map(p => `${p.verse}. ${p.text}`).join('\n') ?? ''}
        translation={isTranslation(viewExplanation?.translation)
          ? viewExplanation.translation
          : 'web'}
        source={viewExplanation?.passages[0]
          ? viewExplanation.question.includes(':')
            ? {
                bookId: viewExplanation.passages[0].bookId,
                chapter: viewExplanation.passages[0].chapter,
                verseNumbers: viewExplanation.passages.map(p => p.verse),
              }
            : {
                bookId: viewExplanation.passages[0].bookId,
                chapter: viewExplanation.passages[0].chapter,
              }
          : undefined}
        readerName={readerName}
        initialChat={viewExplanation?.chat}
        onChatUpdate={handleViewExplanationChatUpdate}
      />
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
  typeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 7,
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
  cardTranslation: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
    opacity: 0.8,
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
  // Insight card: the answer preview sits under the question as quiet subtext.
  cardSubText: {
    fontSize: 13,
    lineHeight: 19,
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
  // Book picker header buttons (circular, icon-only) — matches the Bible picker
  pickerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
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
  bookRowName: { fontSize: 16.5, fontFamily: 'SourceSerif4_400Regular' },
  bookSeparator: { height: 1 },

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
  sortRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sortRowLabel: { fontSize: 16, fontWeight: '500' },
  sortDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 20,
    marginVertical: 8,
  },

  // ── Note modal — mirrors the reader's note sheet (app/(tabs)/bible.tsx) ──
  noteSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginHorizontal: 24,
    marginTop: 22,
    marginBottom: 8,
  },
  noteVerseText: {
    marginHorizontal: 24,
    fontSize: 18,
    lineHeight: 28,
    fontFamily: 'SourceSerif4_400Regular',
    fontStyle: 'italic',
  },
  noteModalBody: {
    flex: 1,
  },
  keyboardClip: { overflow: 'hidden' },
  noteModalContent: {
    paddingBottom: 24,
  },
  noteInputCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  noteInput: {
    // Inside the scrollable body the card can't flex-fill the screen — a
    // generous minimum keeps it an inviting writing area, and it grows with
    // the text from there.
    minHeight: 180,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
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
