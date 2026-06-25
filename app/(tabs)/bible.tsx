import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  useWindowDimensions,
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
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import {
  APP_TRANSLATIONS,
  BIBLE_BOOKS,
  OLD_TESTAMENT,
  NEW_TESTAMENT,
  getVisibleTranslations,
  hasHiddenTranslations,
  translationSupportsBook,
} from '@/constants/BibleBooks';
import type { BibleBook, Translation } from '@/constants/BibleBooks';
import { fetchChapter, hasCachedChapter } from '@/lib/bibleApi';
import type { BibleVerse } from '@/lib/bibleApi';
import { useLastRead } from '@/lib/useLastRead';
import { useReadingHistory } from '@/lib/useReadingHistory';
import { useTranslation } from '@/lib/useTranslation';
import {
  useBibleReaderSettings,
  type BibleReaderFont,
  type BibleReaderSettings,
  type BibleReaderTheme,
} from '@/lib/useBibleReaderSettings';
import { useLibrary } from '@/lib/useLibrary';
import { NativeTabBar } from '@/modules/liquid-glass';
import { searchVerses } from '@/lib/bibleSearch';
import type { SearchResult } from '@/lib/bibleSearch';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { chatAboutBiblePassage, explainBiblePassage, generateReflectionTurn } from '@/lib/bibleExplain';
import { EXPLANATION_STUDY_MARKER } from '@/lib/aiPrompts/bibleExplanationPrompt';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { showAccountUpsell } from '@/lib/accountUpsell';
import { guestFeatureExhausted } from '@/lib/guestQuotaCache';
import type { BibleChatMessage, ReflectionTurn, ReflectionExchange } from '@/lib/bibleExplain';
import { consumeVerseTarget, setVerseTarget } from '@/lib/verseTarget';

const BOOK_SECTIONS = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

function relativeTime(ts: number): string {
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return 'Yesterday';
  if (day < 7) return `${day}d ago`;
  const wk = Math.floor(day / 7);
  if (wk < 5) return `${wk}w ago`;
  return `${Math.floor(day / 30)}mo ago`;
}

const HIGHLIGHT_COLORS = [
  '#F0C050', // warm golden yellow — primary
  '#C4834A', // terracotta — app accent
  '#D4929A', // dusty rose / blush
  '#87A082', // sage green — muted
  '#A89EC2', // soft lavender — muted
];

// Highlight marker fill. Each verse renders one cell per word, so a highlight
// is drawn as a band behind each cell; to make the band corners round only at a
// line's start/end (not at every word seam) neighbouring cells overlap. Overlap
// only stays invisible if the fill is fully OPAQUE, so we pre-blend the saved
// hue onto the reader background at marker strength rather than using a
// translucent backgroundColor. The blend target is the ACTIVE reader page
// (`colors.background` — cream in light, near-black in dark) so the band reads
// as a soft pastel on the light page and a deep, muted tint on the dark page
// instead of a washed-out light block.
function parseHex(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}
function highlightFill(hex: string, bgHex: string): string {
  if (!hex || hex[0] !== '#' || hex.length < 7) return hex;
  const a = 0.5;
  const [r, g, b] = parseHex(hex);
  const [br, bg, bb] = parseHex(bgHex);
  const mix = (c: number, bgc: number) => Math.round(c * a + bgc * (1 - a));
  return `rgb(${mix(r, br)}, ${mix(g, bg)}, ${mix(b, bb)})`;
}

const READER_THEMES: { label: string; value: BibleReaderTheme }[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

const READER_FONTS: { label: string; value: BibleReaderFont }[] = [
  { label: 'Newsreader', value: 'newsreader' },
  { label: 'Serif', value: 'sourceSerif' },
  { label: 'System', value: 'system' },
];

type BibleColors = typeof Colors[keyof typeof Colors];
type ReaderTypography = { fontFamily?: string; fontSize: number; lineHeight: number };

type AiExplainRequest = {
  kind: 'chapter' | 'verse';
  reference: string;
  passageText: string;
  preview: string;
};

// The explanation comes back as a warm reading, then the study marker, then the
// labeled Meaning/Context/For today breakdown. Split the two so the reader sees
// the warm reading by default and can toggle to study. If the marker is missing
// (older response or a model slip), show everything as the reading, no toggle.
function parseExplanation(text: string): { reading: string; study: string | null } {
  const idx = text.indexOf(EXPLANATION_STUDY_MARKER);
  if (idx === -1) return { reading: text.trim(), study: null };
  const reading = text.slice(0, idx).trim();
  const study = text.slice(idx + EXPLANATION_STUDY_MARKER.length).trim();
  return { reading: reading || text.trim(), study: study || null };
}

function getReaderFontFamily(font: BibleReaderFont): string | undefined {
  if (font === 'sourceSerif') return 'SourceSerif4_400Regular';
  if (font === 'newsreader') return 'Newsreader_400Regular';
  return undefined;
}

function getSpacingLabel(lineSpacing: number): string {
  if (lineSpacing <= 9) return 'Tight';
  if (lineSpacing >= 15) return 'Open';
  return 'Comfort';
}

function VerseRow({
  verse,
  cleanText,
  isSelected,
  highlightColor,
  hasNote,
  colors,
  typography,
  onPress,
  onOpenNote,
}: {
  verse: BibleVerse;
  cleanText: string;
  isSelected: boolean;
  highlightColor: string | null;
  hasNote: boolean;
  colors: BibleColors;
  typography: ReaderTypography;
  onPress: () => void;
  onOpenNote: () => void;
}) {
  const verseNumberSize = Math.max(10, Math.round(typography.fontSize * 0.55));
  // Render the verse one word per <Text> in a flex-wrap row instead of a single
  // multiline <Text>. On RN 0.81 + iOS New Architecture, a multiline custom-font
  // <Text> intermittently drops a wrapped line from BOTH its paint and its
  // onTextLayout report while still reserving the line's height (the cut-off
  // verses, e.g. Phil 4:17 / 2:18). Single-line word <Text>es never hit that
  // path; flexbox does the wrapping, so every word always renders.
  const words = cleanText.split(' ');

  // Highlight + selection decorations are drawn as absolutely-positioned layers
  // behind each word cell rather than as per-<Text> backgroundColor /
  // textDecorationLine. Each cell spans its word + trailing space, so adjacent
  // cells on a line butt edge-to-edge: the band and the underline read as ONE
  // continuous stroke per visual line (not a per-word blob / dashed underline).
  // The band is inset vertically so wrapped lines stay separate marker strokes
  // instead of merging into a single block; metrics are derived from the live
  // font size / line height so they track the reader's text-size setting.
  const fontSize = typography.fontSize;
  const lineHeight = typography.lineHeight;
  const leadingHalf = (lineHeight - fontSize) / 2;
  // Band fills most of the line box (so the highlight has breathing room around
  // the glyphs rather than shrink-wrapping them) while leaving a gap so wrapped
  // lines read as separate marker strokes instead of one block.
  const bandGap = 6;
  const bandHeight = lineHeight - bandGap;
  const bandTop = bandGap / 2;
  const bandFill = highlightColor ? highlightFill(highlightColor, colors.background) : null;
  const underlineTop = leadingHalf + fontSize * 0.96;
  // The number cell and the word cells share one lineHeight and the row is
  // flex-start aligned, so all cells are the same height with their tops level.
  // The number's band therefore uses the SAME top as the word bands — any nudge
  // would step it off the line. (A -2.5 nudge used to compensate for the old
  // baseline alignment, which shifted the number cell down; flex-start doesn't.)
  const numberBandTop = bandTop;

  return (
    <Pressable onPress={onPress}>
      {/* Full-bleed row. The reading inset lives on `verseContent`, not the list
          container, so each row spans the whole width — that lets the note dot's
          44pt tap target sit out in the right margin and still receive touches
          (a child outside its item's box does not get taps). */}
      <View>
        <View style={[styles.verseContent, styles.verseWrap]}>
          <View style={styles.wordCell}>
            {/* The number shares the highlight band but is NOT underlined when
                the verse is selected — only the words carry the underline. */}
            {bandFill ? (
              <View
                pointerEvents="none"
                style={[
                  styles.wordDecor,
                  { top: numberBandTop, height: bandHeight, backgroundColor: bandFill },
                ]}
              />
            ) : null}
            <Text
              style={[
                styles.verseNumber,
                { color: colors.accent, fontSize: verseNumberSize, lineHeight: typography.lineHeight },
              ]}
            >
              {verse.verse}
            </Text>
          </View>
          {words.map((word, i) => (
            <View key={i} style={styles.wordCell}>
              {bandFill || isSelected ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.wordDecor,
                    { top: bandTop, height: bandHeight, backgroundColor: bandFill || 'transparent' },
                  ]}
                >
                  {/* Underline lives inside the band so the overlap that hides
                      the band's rounded seams also keeps the underline unbroken
                      (each covering band carries its own segment across). */}
                  {isSelected ? (
                    <View style={[styles.wordUnderline, { top: underlineTop - bandTop, backgroundColor: colors.accent }]} />
                  ) : null}
                </View>
              ) : null}
              <Text style={[{ color: colors.text }, typography]}>
                {i === words.length - 1 ? word : `${word} `}
              </Text>
            </View>
          ))}
        </View>
        {/* Note marker — a small dot in the right margin (mirrors the left reading
            inset, nudged just clear of the text so it never covers a glyph). The
            visible dot is ~7pt; the Pressable is a 44pt tap target centered on
            it. Vertically centered on the first line, level with the verse
            number. */}
        {hasNote ? (
          <Pressable
            onPress={onOpenNote}
            accessibilityLabel="Open note"
            style={[styles.noteHit, { top: typography.lineHeight / 2 - 22 }]}
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.noteDot,
                  { backgroundColor: colors.accent, opacity: pressed ? 0.4 : 1, transform: [{ scale: pressed ? 0.8 : 1 }] },
                ]}
              />
            )}
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

function ReaderCustomizeSheet({
  visible,
  settings,
  colors,
  bottomInset,
  typography,
  onUpdate,
  onReset,
  onClose,
}: {
  visible: boolean;
  settings: BibleReaderSettings;
  colors: BibleColors;
  bottomInset: number;
  typography: ReaderTypography;
  onUpdate: (updates: Partial<BibleReaderSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const lineHeight = settings.fontSize + settings.lineSpacing;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.sheetOverlayBottom} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            styles.readerSheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: bottomInset + 18,
            },
          ]}
        >
          <View style={styles.readerSheetHeader}>
            <View>
              <Text style={[styles.readerSheetKicker, { color: colors.textSecondary }]}>BIBLE</Text>
              <Text style={[styles.readerSheetTitle, { color: colors.text }]}>Customize page</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
            </Pressable>
          </View>

          <View style={[styles.readerPreview, { backgroundColor: colors.background, borderColor: colors.tabBarBorder }]}>
            <Text style={[styles.readerPreviewRef, { color: colors.accent }]}>John 1:1</Text>
            <Text style={[styles.readerPreviewText, { color: colors.text }, typography]}>
              In the beginning was the Word, and the Word was with God.
            </Text>
          </View>

          <View style={styles.readerControls}>
            <ReaderSegmentedControl
              label="Theme"
              options={READER_THEMES}
              value={settings.theme}
              colors={colors}
              onSelect={(theme) => onUpdate({ theme })}
            />

            <ReaderSegmentedControl
              label="Font"
              options={READER_FONTS}
              value={settings.font}
              colors={colors}
              onSelect={(font) => onUpdate({ font })}
            />

            <ReaderStepper
              label="Size"
              value={`${settings.fontSize}`}
              colors={colors}
              canDecrease={settings.fontSize > 16}
              canIncrease={settings.fontSize < 28}
              onDecrease={() => onUpdate({ fontSize: settings.fontSize - 1 })}
              onIncrease={() => onUpdate({ fontSize: settings.fontSize + 1 })}
            />

            <ReaderStepper
              label="Spacing"
              value={`${getSpacingLabel(settings.lineSpacing)} · ${lineHeight}`}
              colors={colors}
              canDecrease={settings.lineSpacing > 8}
              canIncrease={settings.lineSpacing < 18}
              onDecrease={() => onUpdate({ lineSpacing: settings.lineSpacing - 1 })}
              onIncrease={() => onUpdate({ lineSpacing: settings.lineSpacing + 1 })}
            />
          </View>

          <Pressable onPress={onReset} style={({ pressed }) => [styles.readerReset, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="refresh" size={14} color={colors.textSecondary} />
            <Text style={[styles.readerResetText, { color: colors.textSecondary }]}>Reset</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ReaderSegmentedControl<T extends string>({
  label,
  options,
  value,
  colors,
  onSelect,
}: {
  label: string;
  options: { label: string; value: T }[];
  value: T;
  colors: BibleColors;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.readerControlBlock}>
      <Text style={[styles.readerControlLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={[styles.segmented, { backgroundColor: colors.accentSubtle }]}>
        {options.map(option => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => { if (!active) Haptics.selectionAsync(); onSelect(option.value); }}
              style={({ pressed }) => [
                styles.segmentedItem,
                { backgroundColor: active ? colors.surface : 'transparent', opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Text style={[styles.segmentedText, { color: active ? colors.accent : colors.textSecondary }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ReaderStepper({
  label,
  value,
  colors,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
}: {
  label: string;
  value: string;
  colors: BibleColors;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <View style={[styles.readerStepperRow, { borderTopColor: colors.tabBarBorder }]}>
      <Text style={[styles.readerControlLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={styles.readerStepperRight}>
        <Pressable
          onPress={() => { Haptics.selectionAsync(); onDecrease(); }}
          disabled={!canDecrease}
          style={({ pressed }) => [
            styles.readerStepButton,
            { backgroundColor: colors.accentSubtle, opacity: !canDecrease ? 0.35 : pressed ? 0.62 : 1 },
          ]}
        >
          <Ionicons name="remove" size={17} color={colors.accent} />
        </Pressable>
        <Text style={[styles.readerStepperValue, { color: colors.text }]}>{value}</Text>
        <Pressable
          onPress={() => { Haptics.selectionAsync(); onIncrease(); }}
          disabled={!canIncrease}
          style={({ pressed }) => [
            styles.readerStepButton,
            { backgroundColor: colors.accentSubtle, opacity: !canIncrease ? 0.35 : pressed ? 0.62 : 1 },
          ]}
        >
          <Ionicons name="add" size={17} color={colors.accent} />
        </Pressable>
      </View>
    </View>
  );
}

export default function BibleScreen() {
  const [readerSettings, setReaderSettings, resetReaderSettings] = useBibleReaderSettings();
  const scheme = readerSettings.theme;
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [translation, setTranslation] = useTranslation();
  const { profile } = useOnboardingProfile();
  // First name woven into AI explanations/chat so they speak to the reader.
  const readerName = profile?.name?.trim().split(' ')[0] || null;
  const [{ bookId, chapter }, setLastRead] = useLastRead();
  const {
    items: readingHistory,
    record: recordReadingHistory,
    clearAll: clearReadingHistory,
  } = useReadingHistory();
  const readerTypography = useMemo(() => {
    const fontFamily = getReaderFontFamily(readerSettings.font);
    return {
      ...(fontFamily ? { fontFamily } : {}),
      fontSize: readerSettings.fontSize,
      lineHeight: readerSettings.fontSize + readerSettings.lineSpacing,
    };
  }, [readerSettings.font, readerSettings.fontSize, readerSettings.lineSpacing]);

  const {
    highlights: libraryHighlights,
    notes: libraryNotes,
    saveHighlight,
    deleteHighlight,
    saveNote,
    deleteNote,
    saveReflection,
    refresh: refreshLibrary,
  } = useLibrary();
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
  const [focusRange, setFocusRange] = useState<{ start: number; end: number } | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const selectedVersesRef = useRef<Set<number>>(new Set());
  const popupOpenRef = useRef(false);
  const tabBarWasShown = useRef(false);
  const customizeTabBarWasShown = useRef(false);
  const aiTabBarWasShown = useRef(false);
  const aiRequestId = useRef(0);
  const reflectTabBarWasShown = useRef(false);
  const reflectRequestId = useRef(0);
  // Monotonic id for the chapter loader. Bumped before every fetch and re-read
  // after it resolves so a response for a book/chapter/translation the reader
  // has since navigated away from is discarded (never written into verses /
  // loading / error). Rapid navigation otherwise paints an old chapter's text
  // under the current header.
  const loadRequestId = useRef(0);
  const popupAnim = useSharedValue(0);
  const headerCollapsed = useSharedValue(0);
  const headerCollapsedRef = useRef(false);

  const scrollRef = useRef<ScrollView>(null);
  const lastScrollY = useRef(0);
  const tabBarShown = useRef(true);
  // True only while this screen is the focused tab. The ScrollView keeps firing
  // momentum onScroll events after you flick-scroll and switch tabs (the screen
  // stays mounted), and those late events must NOT touch the shared native tab
  // bar — otherwise a stray dy>10 hides it on whatever tab is now focused.
  const isFocusedRef = useRef(false);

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
    isFocusedRef.current = true;
    if (Platform.OS === 'ios') {
      NativeTabBar.setVisible(true, false);
      tabBarShown.current = true;
    }
    headerCollapsedRef.current = false;
    headerCollapsed.value = withTiming(0, { duration: 200 });

    const target = consumeVerseTarget();
    if (target !== null) setFocusRange({ start: target.verse, end: target.verseEnd ?? target.verse });

    refreshLibrary();

    return () => {
      // Mark unfocused FIRST so any in-flight momentum scroll events bail out of
      // the tab-bar logic below instead of re-hiding the bar on the next tab.
      isFocusedRef.current = false;
      if (Platform.OS === 'ios') {
        NativeTabBar.setVisible(true, false);
        tabBarShown.current = true;
      }
    };
  }, [headerCollapsed, refreshLibrary]));

  const [bookPickerVisible, setBookPickerVisible] = useState(false);
  const [translationPickerVisible, setTranslationPickerVisible] = useState(false);
  const [showMoreTranslations, setShowMoreTranslations] = useState(false);
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  const [customizeVisible, setCustomizeVisible] = useState(false);
  const [pickerBook, setPickerBook] = useState<BibleBook | null>(null);
  const [pickerHistory, setPickerHistory] = useState(false);

  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [aiVisible, setAiVisible] = useState(false);
  const [aiRequest, setAiRequest] = useState<AiExplainRequest | null>(null);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiChatMessages, setAiChatMessages] = useState<BibleChatMessage[]>([]);
  const [aiChatInput, setAiChatInput] = useState('');
  const [aiChatLoading, setAiChatLoading] = useState(false);
  const [aiChatError, setAiChatError] = useState<string | null>(null);
  // false → warm reading (default); true → Meaning/Context/For today breakdown.
  const [aiStudyView, setAiStudyView] = useState(false);

  const [reflectVisible, setReflectVisible] = useState(false);
  // The guided pause: each AI beat (reflectTurns) and the reader's answered
  // questions (reflectExchanges) that let the next beat respond to their words.
  const [reflectTurns, setReflectTurns] = useState<ReflectionTurn[]>([]);
  const [reflectExchanges, setReflectExchanges] = useState<ReflectionExchange[]>([]);
  const [reflectDraft, setReflectDraft] = useState('');
  const [reflectLoading, setReflectLoading] = useState(false);
  const [reflectDone, setReflectDone] = useState(false);
  const [reflectError, setReflectError] = useState<string | null>(null);
  // The reader's last words, shown back atop the next beat so they feel heard.
  const [reflectLastAnswer, setReflectLastAnswer] = useState('');

  const bookMeta = BIBLE_BOOKS.find(b => b.id === bookId);
  const bookName = bookMeta?.name ?? bookId;
  const totalChapters = bookMeta?.chapters ?? 1;
  const translationAvailable = bookMeta ? translationSupportsBook(translation, bookMeta) : true;
  const visibleTranslations = getVisibleTranslations(APP_TRANSLATIONS, showMoreTranslations);

  // Chapter-grid cell size: 5 columns, 20px gutters, 8px gaps → fills the sheet edge-to-edge.
  const { width: windowWidth } = useWindowDimensions();
  const chapterCellSize = useMemo(() => Math.floor((windowWidth - 72) / 5), [windowWidth]);

  useEffect(() => {
    if (bookMeta && !translationSupportsBook(translation, bookMeta)) {
      setTranslation('kjv');
    }
  }, [bookMeta, translation, setTranslation]);

  // Record visited chapters for the "Recent" history in the book picker.
  // Skip the first run so the pre-hydration default isn't logged as a phantom visit.
  const historyMountRef = useRef(false);
  useEffect(() => {
    if (!historyMountRef.current) {
      historyMountRef.current = true;
      return;
    }
    if (bookMeta) recordReadingHistory(bookId, chapter);
  }, [bookId, chapter, bookMeta, recordReadingHistory]);

  const load = useCallback(async (bId: string, ch: number, tr: Translation) => {
    // Discard a stale response if the reader changed book, chapter, or
    // translation while this fetch was in flight (matches the requestId idiom
    // used by the AI/reflection paths). Guards verses, loading, AND error so a
    // late request can't paint an old chapter or flip the flags for one the
    // reader already left.
    const requestId = loadRequestId.current + 1;
    loadRequestId.current = requestId;
    if (!hasCachedChapter(bId, ch, tr)) setLoading(true);
    setError(false);
    try {
      const data = await fetchChapter(bId, ch, tr);
      if (loadRequestId.current === requestId) setVerses(data.verses);
    } catch {
      if (loadRequestId.current === requestId) setError(true);
    } finally {
      if (loadRequestId.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Restore tab bar if the popup was hiding it when the chapter changed
    if (Platform.OS === 'ios' && !tabBarShown.current) {
      tabBarShown.current = true;
      NativeTabBar.setVisible(true, false);
    }
    tabBarWasShown.current = false;

    const target = consumeVerseTarget();
    selectedVersesRef.current = new Set();
    popupOpenRef.current = false;
    setSelectedVerses([]);
    setFocusRange(target ? { start: target.verse, end: target.verseEnd ?? target.verse } : null);
    setPopupOpen(false);
    popupAnim.value = 0;
    scrollRef.current?.scrollTo({ y: 0, animated: false });

    // Restore persisted highlights for this chapter (read ref to avoid re-running on every highlight change)
    const chapterHighlights = libraryHighlightsRef.current.filter(
      h => h.bookId === bookId && h.chapter === chapter && h.translation === translation
    );
    const highlightMap: Record<number, string> = {};
    chapterHighlights.forEach(h => {
      for (let v = h.verse; v <= (h.verseEnd ?? h.verse); v++) highlightMap[v] = h.color;
    });
    setHighlights(highlightMap);

    if (!translationAvailable) return;

    load(bookId, chapter, translation).then(() => {
      if (chapter > 1) fetchChapter(bookId, chapter - 1, translation).catch(() => {});
      if (chapter < totalChapters) fetchChapter(bookId, chapter + 1, translation).catch(() => {});
    });
  }, [bookId, chapter, translation, load, popupAnim, totalChapters, translationAvailable]);

  // Re-sync highlight map whenever the library changes (e.g. deleted from the Library screen)
  useEffect(() => {
    const chapterHighlights = libraryHighlights.filter(
      h => h.bookId === bookId && h.chapter === chapter && h.translation === translation
    );
    const highlightMap: Record<number, string> = {};
    chapterHighlights.forEach(h => {
      for (let v = h.verse; v <= (h.verseEnd ?? h.verse); v++) highlightMap[v] = h.color;
    });
    setHighlights(highlightMap);
  }, [libraryHighlights, bookId, chapter, translation]);

  // The set of verses in the open chapter that have a saved note, so the reader
  // can mark each one with a tappable note glyph. Recomputes when a note is
  // added or removed (here or from the Library screen).
  const notesByVerse = useMemo(() => {
    const set = new Set<number>();
    libraryNotes.forEach(n => {
      if (n.bookId === bookId && n.chapter === chapter && n.translation === translation) set.add(n.verse);
    });
    return set;
  }, [libraryNotes, bookId, chapter, translation]);

  // The saved note (if any) for the verse the note modal is open on — used to
  // update it, or to delete it when the user clears the text and confirms.
  const existingNoteForVerse = useMemo(
    () => libraryNotes.find(
      n => n.bookId === bookId && n.chapter === chapter && n.verse === noteVerseNum && n.translation === translation,
    ),
    [libraryNotes, bookId, chapter, noteVerseNum, translation],
  );

  // The draft differs from what's saved — only then is the confirm (✓) actionable.
  // Just opening a note leaves it unchanged, so ✓ stays disabled and only ✕ acts.
  const noteDirty = noteDraftText.trim() !== (existingNoteForVerse?.noteText ?? '');

  async function executeSearch(query: string) {
    if (!query.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSearchLoading(true);
    setSearchError(null);
    setSearchResults([]);
    try {
      assertAiInputAllowed(query.trim());
      const results = await searchVerses(query.trim(), translation);
      if (results.length === 0) {
        setSearchError('No verses matched that. Try rephrasing, or search a theme like hope, fear, or forgiveness.');
      } else {
        setSearchResults(results);
      }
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
    Haptics.selectionAsync();
    setVerseTarget(result.verse);
    setLastRead({ bookId: result.bookId, chapter: result.chapter });
    closeSearch();
  }

  function cleanVerseText(text: string) {
    return text.trim().replace(/\s*\n\s*/g, ' ');
  }

  function buildSelectedAiRequest(): AiExplainRequest | null {
    const selected = [...selectedVersesRef.current].sort((a, b) => a - b);
    if (selected.length === 0) return null;

    const reference = selected.length === 1
      ? `${bookName} ${chapter}:${selected[0]}`
      : `${bookName} ${chapter}:${selected.join(', ')}`;
    const selectedVerseText = selected
      .map(num => {
        const verse = verses.find(v => v.verse === num);
        return verse ? `${num}. ${cleanVerseText(verse.text)}` : '';
      })
      .filter(Boolean)
      .join('\n');
    const preview = selected.length === 1
      ? selectedVerseText.replace(/^\d+\.\s*/, '')
      : `${selected.length} verses selected`;

    return {
      kind: 'verse',
      reference,
      passageText: selectedVerseText,
      preview,
    };
  }

  function buildChapterAiRequest(): AiExplainRequest {
    return {
      kind: 'chapter',
      reference: `${bookName} ${chapter}`,
      passageText: buildChapterPassageText(),
      preview: `${verses.length} verses in ${translation.toUpperCase()}`,
    };
  }

  function buildChapterPassageText() {
    return verses.map(v => `${v.verse}. ${cleanVerseText(v.text)}`).join('\n');
  }

  async function startAiExplanation(request: AiExplainRequest, restoreTabBar: boolean) {
    // Guest already out of explanations → show the pop-up and DON'T open the
    // panel. Opening this modal and the account modal in the same tick freezes
    // iOS (you can't present one modal while another is transitioning).
    if (guestFeatureExhausted('explanation')) {
      showAccountUpsell('explanation');
      return;
    }
    // Opening the AI panel is a focal moment — a soft impact marks the commitment.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const requestId = aiRequestId.current + 1;
    aiRequestId.current = requestId;
    aiTabBarWasShown.current = restoreTabBar;

    if (restoreTabBar && Platform.OS === 'ios') {
      tabBarShown.current = false;
      NativeTabBar.setVisible(false, true);
    }

    setAiVisible(true);
    setAiRequest(request);
    setAiText('');
    setAiError(null);
    setAiLoading(true);
    setAiStudyView(false);
    setAiChatOpen(false);
    setAiChatMessages([]);
    setAiChatInput('');
    setAiChatLoading(false);
    setAiChatError(null);

    try {
      const result = await explainBiblePassage({
        kind: request.kind,
        reference: request.reference,
        passageText: request.passageText,
        translation,
        readerName,
      });
      if (aiRequestId.current === requestId) setAiText(result);
    } catch (e: unknown) {
      if (aiRequestId.current === requestId) {
        // GuestLimitError carries an empty message → no inline text shows; the
        // global pop-up is the surface. (Backstop only — the guard above stops it
        // before the panel opens in the common case.)
        setAiError(e instanceof Error ? e.message : 'Explanation failed - please try again');
      }
    } finally {
      if (aiRequestId.current === requestId) setAiLoading(false);
    }
  }

  function explainSelectedVerses() {
    const request = buildSelectedAiRequest();
    if (!request) return;
    const restoreTabBar = tabBarWasShown.current || tabBarShown.current;
    closePopup(false);
    startAiExplanation(request, restoreTabBar);
  }

  function explainChapter() {
    if (verses.length === 0) return;
    // Block before dismissing the (modal) menu, so we never dismiss one modal and
    // present the account pop-up in the same tick (the iOS freeze).
    if (guestFeatureExhausted('explanation')) {
      showAccountUpsell('explanation');
      return;
    }
    setMoreMenuVisible(false);
    startAiExplanation(buildChapterAiRequest(), tabBarShown.current);
  }

  async function startReflection() {
    if (verses.length === 0) return;
    // Shares the 'explanation' allowance — block before the reflection modal
    // opens so it never collides with the account pop-up (see startAiExplanation).
    if (guestFeatureExhausted('explanation')) {
      showAccountUpsell('explanation');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const requestId = reflectRequestId.current + 1;
    reflectRequestId.current = requestId;
    reflectTabBarWasShown.current = tabBarShown.current;

    setMoreMenuVisible(false);
    setReflectVisible(true);
    setReflectTurns([]);
    setReflectExchanges([]);
    setReflectDraft('');
    setReflectLastAnswer('');
    setReflectDone(false);
    setReflectError(null);
    setReflectLoading(true);

    if (Platform.OS === 'ios' && tabBarShown.current) {
      tabBarShown.current = false;
      NativeTabBar.setVisible(false, true);
    }

    try {
      const turn = await generateReflectionTurn({
        reference: `${bookName} ${chapter}`,
        passageText: buildChapterPassageText(),
        translation,
        readerName,
        stage: 'open',
        exchanges: [],
      });
      if (reflectRequestId.current === requestId) setReflectTurns([turn]);
    } catch (e: unknown) {
      if (reflectRequestId.current === requestId) {
        setReflectError(e instanceof Error && e.message ? e.message : 'Reflection failed - please try again');
      }
    } finally {
      if (reflectRequestId.current === requestId) setReflectLoading(false);
    }
  }

  // The reader either answers (the pause responds, then deepens) or chooses to
  // sit (answer === null → straight to a verse to carry). Closes after a couple
  // of answered questions so it stays a pause, not an interrogation.
  async function advanceReflection(answer: string | null) {
    const currentTurn = reflectTurns[reflectTurns.length - 1];
    if (!currentTurn || reflectLoading) return;

    const trimmed = answer?.trim() ?? '';
    const nextExchanges: ReflectionExchange[] =
      trimmed && currentTurn.question
        ? [...reflectExchanges, { question: currentTurn.question, answer: trimmed }]
        : reflectExchanges;

    const QUESTION_LIMIT = 2;
    const stage: 'continue' | 'close' =
      answer === null || nextExchanges.length >= QUESTION_LIMIT ? 'close' : 'continue';

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const requestId = reflectRequestId.current + 1;
    reflectRequestId.current = requestId;

    setReflectExchanges(nextExchanges);
    setReflectDraft('');
    setReflectLastAnswer(trimmed);
    setReflectError(null);
    setReflectLoading(true);

    try {
      const turn = await generateReflectionTurn({
        reference: `${bookName} ${chapter}`,
        passageText: buildChapterPassageText(),
        translation,
        readerName,
        stage,
        exchanges: nextExchanges,
      });
      if (reflectRequestId.current === requestId) {
        setReflectTurns(prev => [...prev, turn]);
        if (stage === 'close' || turn.question === null) setReflectDone(true);
      }
    } catch (e: unknown) {
      if (reflectRequestId.current === requestId) {
        setReflectError(e instanceof Error && e.message ? e.message : 'Reflection failed - please try again');
      }
    } finally {
      if (reflectRequestId.current === requestId) setReflectLoading(false);
    }
  }

  function closeReflectModal() {
    reflectRequestId.current += 1;
    setReflectVisible(false);
    setReflectLoading(false);
    setReflectError(null);
    if (reflectTabBarWasShown.current && Platform.OS === 'ios') {
      tabBarShown.current = true;
      NativeTabBar.setVisible(true, true);
    }
  }

  function saveAndCloseReflection() {
    // Keep the reflection only when the reader actually wrote something — a pure
    // sit-through leaves nothing personal worth saving.
    if (reflectExchanges.length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      saveReflection({
        bookId,
        bookName,
        chapter,
        chapterText: buildChapterPassageText(),
        questions: reflectExchanges.map(e => e.question),
        answers: reflectExchanges.map(e => e.answer),
        translation,
      });
    }
    closeReflectModal();
  }

  function closeAiModal() {
    aiRequestId.current += 1;
    setAiVisible(false);
    setAiLoading(false);
    setAiError(null);
    setAiChatLoading(false);
    setAiChatError(null);
    if (aiTabBarWasShown.current && Platform.OS === 'ios') {
      tabBarShown.current = true;
      NativeTabBar.setVisible(true, true);
    }
  }

  async function sendAiChatQuestion() {
    const question = aiChatInput.trim();
    if (!question || !aiRequest || aiChatLoading) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const requestId = aiRequestId.current;
    const nextMessages: BibleChatMessage[] = [
      ...aiChatMessages,
      { role: 'user', content: question },
    ];

    setAiChatMessages(nextMessages);
    setAiChatInput('');
    setAiChatError(null);
    setAiChatLoading(true);

    try {
      const answer = await chatAboutBiblePassage({
        reference: aiRequest.reference,
        passageText: aiRequest.passageText,
        translation,
        messages: nextMessages,
        readerName,
      });
      if (aiRequestId.current === requestId) {
        setAiChatMessages([...nextMessages, { role: 'assistant', content: answer }]);
      }
    } catch (e: unknown) {
      if (aiRequestId.current === requestId) {
        setAiChatError(e instanceof Error ? e.message : 'Answer failed - please try again');
      }
    } finally {
      if (aiRequestId.current === requestId) setAiChatLoading(false);
    }
  }

  // Pull up the note for a verse, pre-filled with whatever was last saved. Used
  // by both the selection popup's "Note" action and the inline note glyph.
  function openNoteForVerse(verseNum: number) {
    if (!verseNum) return;
    const existing = libraryNotes.find(
      n => n.bookId === bookId && n.chapter === chapter && n.verse === verseNum && n.translation === translation,
    );
    setNoteVerseNum(verseNum);
    setNoteDraftText(existing?.noteText ?? '');
    closePopup(false);
    setNoteModalVisible(true);
  }

  function closeNoteModal() {
    setNoteModalVisible(false);
    if (tabBarWasShown.current && Platform.OS === 'ios') {
      tabBarShown.current = true;
      NativeTabBar.setVisible(true, true);
    }
  }

  function goChapter(delta: number) {
    const next = chapter + delta;
    if (next < 1 || next > totalChapters) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLastRead({ bookId, chapter: next });
  }

  function pickChapter(book: BibleBook, ch: number) {
    Haptics.selectionAsync();
    setLastRead({ bookId: book.id, chapter: ch });
    setBookPickerVisible(false);
    setPickerBook(null);
    setPickerHistory(false);
  }

  function closeBookPicker() {
    setBookPickerVisible(false);
    setPickerBook(null);
    setPickerHistory(false);
  }

  function openCustomizeSheet() {
    setMoreMenuVisible(false);
    customizeTabBarWasShown.current = tabBarShown.current;
    if (tabBarShown.current && Platform.OS === 'ios') {
      tabBarShown.current = false;
      NativeTabBar.setVisible(false, true);
    }
    setCustomizeVisible(true);
  }

  function closeCustomizeSheet() {
    setCustomizeVisible(false);
    if (customizeTabBarWasShown.current && Platform.OS === 'ios') {
      tabBarShown.current = true;
      NativeTabBar.setVisible(true, true);
    }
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
    Haptics.selectionAsync();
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
    Haptics.selectionAsync();
    const text = selected
      .map(num => {
        const v = verses.find(verse => verse.verse === num);
        return v ? `${v.book_name} ${v.chapter}:${v.verse} — ${v.text.trim()}` : '';
      })
      .filter(Boolean)
      .join('\n');
    try {
      await Share.share({ message: text });
    } finally {
      closePopup();
    }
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

    // Only the focused tab may drive the shared native bar. A blurred Bible
    // screen still emits momentum onScroll events after a fast flick + tab
    // switch; without this guard a late event hides the bar on the new tab.
    if (Platform.OS === 'ios' && isFocusedRef.current) {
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

  const currentReflectTurn = reflectTurns[reflectTurns.length - 1] ?? null;
  const reflectIsOpening = reflectTurns.length === 1 && reflectExchanges.length === 0;
  const reflectIsClosing = reflectDone || (currentReflectTurn ? currentReflectTurn.question === null : false);
  const canAdvanceReflection = reflectDraft.trim().length > 0;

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
              onPress={() => { setPickerBook(null); setPickerHistory(false); setBookPickerVisible(true); }}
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
      ) : focusRange !== null ? (
        <View style={[styles.passageFocus, { paddingTop: headerH, paddingBottom: insets.bottom + 60 }]}>
          {verses.filter(v => v.verse >= focusRange.start && v.verse <= focusRange.end).map((v) => {
            const isSelected = selectedVerses.includes(v.verse);
            const cleanText = cleanVerseText(v.text);
            return (
              <VerseRow
                key={v.verse}
                verse={v}
                cleanText={cleanText}
                isSelected={isSelected}
                highlightColor={highlights[v.verse] ?? null}
                hasNote={notesByVerse.has(v.verse)}
                colors={colors}
                typography={readerTypography}
                onPress={() => handleVersePress(v.verse)}
                onOpenNote={() => openNoteForVerse(v.verse)}
              />
            );
          })}
          <Pressable
            onPress={() => setFocusRange(null)}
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
          {/* Chapters are small enough to keep mounted, and ScrollView avoids
              VirtualizedList's iOS text-cell clipping path for wrapped verses. */}
          {verses.map(v => (
            <VerseRow
              key={v.verse}
              verse={v}
              cleanText={cleanVerseText(v.text)}
              isSelected={selectedVerses.includes(v.verse)}
              highlightColor={highlights[v.verse] ?? null}
              hasNote={notesByVerse.has(v.verse)}
              colors={colors}
              typography={readerTypography}
              onPress={() => handleVersePress(v.verse)}
              onOpenNote={() => openNoteForVerse(v.verse)}
            />
          ))}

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

            <View style={styles.navCenter}>
              <Pressable
                onPress={startReflection}
                style={({ pressed }) => [
                  styles.navReflectBtn,
                  {
                    borderColor: colors.accent + '80',
                    backgroundColor: 'transparent',
                    opacity: pressed ? 0.62 : 1,
                  },
                ]}
              >
                <Text style={[styles.navReflectText, { color: colors.accent }]}>Reflect</Text>
              </Pressable>
            </View>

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
                const sel = [...selectedVersesRef.current].sort((a, b) => a - b);
                if (sel.length === 0) { closePopup(); return; }
                const selSet = new Set(sel);
                const allHaveColor = sel.every(n => highlights[n] === color);
                const chapHls = libraryHighlights.filter(
                  h => h.bookId === bookId && h.chapter === chapter && h.translation === translation,
                );

                if (allHaveColor) {
                  // Remove: delete every saved item that overlaps the selection,
                  // and clear their full ranges from the local color map.
                  const overlapping = chapHls.filter(h => {
                    for (let v = h.verse; v <= (h.verseEnd ?? h.verse); v++) if (selSet.has(v)) return true;
                    return false;
                  });
                  const toClear = new Set<number>(sel);
                  overlapping.forEach(h => {
                    for (let v = h.verse; v <= (h.verseEnd ?? h.verse); v++) toClear.add(v);
                  });
                  setHighlights(prev => {
                    const next = { ...prev };
                    toClear.forEach(v => { delete next[v]; });
                    return next;
                  });
                  overlapping.forEach(h => deleteHighlight(bookId, chapter, h.verse, translation));
                } else {
                  // Add: color the selection and save ONE highlight per contiguous
                  // run, so 8:1-8:3 becomes a single 8:1-3 item.
                  setHighlights(prev => {
                    const next = { ...prev };
                    sel.forEach(n => { next[n] = color; });
                    return next;
                  });
                  const runs: number[][] = [];
                  for (const n of sel) {
                    const last = runs[runs.length - 1];
                    if (last && n === last[last.length - 1] + 1) last.push(n);
                    else runs.push([n]);
                  }
                  runs.forEach(run => {
                    const verseText = run
                      .map(n => verses.find(v => v.verse === n)?.text.trim() ?? '')
                      .filter(Boolean)
                      .join(' ');
                    saveHighlight({
                      bookId,
                      bookName: bookMeta?.name ?? bookId,
                      chapter,
                      verse: run[0],
                      verseEnd: run.length > 1 ? run[run.length - 1] : undefined,
                      verseText,
                      color,
                      translation,
                    });
                  });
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
          <Pressable
            onPress={explainSelectedVerses}
            style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="book-outline" size={21} color={colors.accent} />
            <Text style={[styles.popupActionLabel, { color: colors.text }]}>Explain</Text>
          </Pressable>
          <Pressable
            onPress={() => openNoteForVerse([...selectedVersesRef.current].sort((a, b) => a - b)[0])}
            style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="create-outline" size={21} color={colors.accent} />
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
            <View style={styles.pickerIconBtn} />
            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]} numberOfLines={1}>Search</Text>
            <Pressable
              onPress={closeSearch}
              hitSlop={10}
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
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

      {/* ── AI explanation modal ── */}
      <Modal
        visible={aiVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeAiModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalContainer, { backgroundColor: colors.background }]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <View style={styles.pickerIconBtn} />
            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]} numberOfLines={1}>Explanation</Text>
            <Pressable
              onPress={closeAiModal}
              hitSlop={10}
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[styles.aiBody, { paddingBottom: insets.bottom + 28 }]}
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.aiHero, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
              <Text style={[styles.aiKicker, { color: colors.accent }]}>
                {aiRequest?.kind === 'chapter' ? 'Chapter insight' : 'Verse insight'}
              </Text>
              <Text style={[styles.aiReference, { color: colors.text }]}>{aiRequest?.reference}</Text>
              <Text
                style={[
                  styles.aiPreview,
                  aiRequest?.kind === 'verse' && styles.aiScripturePreview,
                  { color: colors.textSecondary },
                ]}
                numberOfLines={aiRequest?.kind === 'chapter' ? 1 : 4}
              >
                {aiRequest?.preview}
              </Text>
            </View>

            {aiLoading ? (
              <View style={styles.aiState}>
                <ActivityIndicator size="large" color={colors.accent} />
                <Text style={[styles.aiStateText, { color: colors.textSecondary }]}>Preparing explanation...</Text>
              </View>
            ) : aiError ? (
              <View style={[styles.aiErrorBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                <Ionicons name="alert-circle-outline" size={30} color={colors.textSecondary} />
                <Text style={[styles.errorText, { color: colors.text }]}>{aiError}</Text>
                <Pressable
                  onPress={() => aiRequest && startAiExplanation(aiRequest, aiTabBarWasShown.current)}
                  style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}
                >
                  <Text style={[styles.retryLabel, { color: colors.accent }]}>Try again</Text>
                </Pressable>
              </View>
            ) : aiText ? (
              <View style={styles.aiSections}>
                {(() => {
                  const { reading, study } = parseExplanation(aiText);
                  const showStudy = aiStudyView && !!study;
                  return (
                    <>
                      {showStudy ? (
                        study!.split(/\n{2,}/).filter(Boolean).map((section, index) => {
                          const lines = section.split('\n').filter(Boolean);
                          const title = lines[0] ?? '';
                          const body = lines.slice(1).join('\n');
                          const hasBody = body.trim().length > 0;
                          return (
                            <View
                              key={`${title}-${index}`}
                              style={[styles.aiSectionCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}
                            >
                              {hasBody && <Text style={[styles.aiSectionTitle, { color: colors.accent }]}>{title}</Text>}
                              <Text style={[styles.aiSectionText, { color: colors.text }]}>
                                {hasBody ? body : section}
                              </Text>
                            </View>
                          );
                        })
                      ) : (
                        <View style={[styles.aiSectionCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                          {reading.split(/\n{2,}/).filter(Boolean).map((para, index) => (
                            <Text
                              key={index}
                              style={[styles.aiSectionText, { color: colors.text }, index > 0 && styles.aiReadingSpacer]}
                            >
                              {para.trim()}
                            </Text>
                          ))}
                        </View>
                      )}

                      {study ? (
                        <Pressable
                          onPress={() => { Haptics.selectionAsync(); setAiStudyView(v => !v); }}
                          style={({ pressed }) => [
                            styles.aiViewToggle,
                            { borderColor: colors.tabBarBorder, opacity: pressed ? 0.6 : 1 },
                          ]}
                        >
                          <Ionicons
                            name={showStudy ? 'reader-outline' : 'list-outline'}
                            size={15}
                            color={colors.accent}
                          />
                          <Text style={[styles.aiViewToggleText, { color: colors.accent }]}>
                            {showStudy ? 'Reading view' : 'Study view'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </>
                  );
                })()}

                {!aiChatOpen ? (
                  <Pressable
                    onPress={() => setAiChatOpen(true)}
                    style={({ pressed }) => [
                      styles.aiAskButton,
                      { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.accent} />
                    <Text style={[styles.aiAskButtonText, { color: colors.accent }]}>Ask anything</Text>
                  </Pressable>
                ) : (
                  <View style={[styles.aiChatBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                    <Text style={[styles.aiChatTitle, { color: colors.text }]}>Ask anything</Text>

                    {aiChatMessages.length === 0 ? (
                      <Text style={[styles.aiChatHint, { color: colors.textSecondary }]}>
                        Ask a follow-up about the passage, the context, or how it applies.
                      </Text>
                    ) : (
                      <View style={styles.aiChatMessages}>
                        {aiChatMessages.map((message, index) => {
                          const isUser = message.role === 'user';
                          return (
                            <View
                              key={`${message.role}-${index}`}
                              style={[
                                styles.aiChatBubble,
                                isUser ? styles.aiChatBubbleUser : styles.aiChatBubbleAssistant,
                                {
                                  backgroundColor: isUser ? colors.accent : colors.accentSubtle,
                                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                                },
                              ]}
                            >
                              <Text style={[styles.aiChatBubbleText, { color: isUser ? '#fff' : colors.text }]}>
                                {message.content}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    )}

                    {aiChatError && (
                      <Text style={[styles.aiChatError, { color: colors.accent }]}>{aiChatError}</Text>
                    )}

                    <View style={[styles.aiChatInputRow, { borderColor: colors.tabBarBorder }]}>
                      <TextInput
                        style={[styles.aiChatInput, { color: colors.text }]}
                        placeholder="Ask a follow-up..."
                        placeholderTextColor={colors.textSecondary}
                        value={aiChatInput}
                        onChangeText={setAiChatInput}
                        multiline
                      />
                      <Pressable
                        onPress={sendAiChatQuestion}
                        disabled={!aiChatInput.trim() || aiChatLoading}
                        style={({ pressed }) => [
                          styles.aiChatSend,
                          {
                            backgroundColor: colors.accentSubtle,
                            opacity: !aiChatInput.trim() || aiChatLoading ? 0.4 : pressed ? 0.6 : 1,
                          },
                        ]}
                      >
                        {aiChatLoading ? (
                          <ActivityIndicator size="small" color={colors.accent} />
                        ) : (
                          <Ionicons name="arrow-forward" size={19} color={colors.accent} />
                        )}
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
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
            {pickerBook || pickerHistory ? (
              <Pressable
                onPress={() => { setPickerBook(null); setPickerHistory(false); }}
                hitSlop={10}
                style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="chevron-back" size={23} color={colors.accent} />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => setPickerHistory(true)}
                hitSlop={10}
                style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="time-outline" size={22} color={colors.accent} />
              </Pressable>
            )}

            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]} numberOfLines={1}>
              {pickerHistory ? 'Recent' : pickerBook ? pickerBook.name : 'Choose Book'}
            </Text>

            {pickerBook ? (
              <View style={styles.pickerIconBtn} />
            ) : (
              <Pressable
                onPress={closeBookPicker}
                hitSlop={10}
                style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="checkmark" size={24} color={colors.accent} />
              </Pressable>
            )}
          </View>

          {pickerHistory ? (
            // Recently visited chapters
            readingHistory.length === 0 ? (
              <View style={styles.historyEmpty}>
                <View style={[styles.historyEmptyIcon, { backgroundColor: colors.accentSubtle }]}>
                  <Ionicons name="time-outline" size={26} color={colors.accent} />
                </View>
                <Text style={[styles.historyEmptyTitle, { color: colors.text }]}>No history yet</Text>
                <Text style={[styles.historyEmptySub, { color: colors.textSecondary }]}>
                  Chapters you read will appear here for quick access.
                </Text>
              </View>
            ) : (
              <FlatList
                data={readingHistory}
                keyExtractor={(item) => `${item.bookId}:${item.chapter}:${item.visitedAt}`}
                contentContainerStyle={styles.bookList}
                showsVerticalScrollIndicator={false}
                renderItem={({ item, index }) => {
                  const book = BIBLE_BOOKS.find(b => b.id === item.bookId);
                  if (!book) return null;
                  const isCurrent = item.bookId === bookId && item.chapter === chapter;
                  return (
                    <Pressable
                      onPress={() => pickChapter(book, item.chapter)}
                      style={({ pressed }) => [
                        styles.bookRow,
                        {
                          backgroundColor: isCurrent ? colors.accentSubtle : colors.surface,
                          opacity: pressed ? 0.7 : 1,
                        },
                        index === 0 && styles.bookRowFirst,
                        index === readingHistory.length - 1 && styles.bookRowLast,
                      ]}
                    >
                      <View style={styles.historyRowLeft}>
                        <Ionicons
                          name="book-outline"
                          size={15}
                          color={isCurrent ? colors.accent : colors.textSecondary}
                        />
                        <Text style={[styles.bookRowName, { color: isCurrent ? colors.accent : colors.text }]}>
                          {book.name} {item.chapter}
                        </Text>
                      </View>
                      <Text style={[styles.bookRowChapters, { color: colors.textSecondary }]}>
                        {relativeTime(item.visitedAt)}
                      </Text>
                    </Pressable>
                  );
                }}
                ItemSeparatorComponent={() => (
                  <View style={[styles.separator, { backgroundColor: colors.background }]} />
                )}
                ListFooterComponent={
                  <Pressable
                    onPress={clearReadingHistory}
                    style={({ pressed }) => [styles.historyClearBtn, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Ionicons name="trash-outline" size={15} color={colors.textSecondary} />
                    <Text style={[styles.historyClearText, { color: colors.textSecondary }]}>Clear history</Text>
                  </Pressable>
                }
              />
            )
          ) : pickerBook ? (
            // Chapter grid — serif numerals, editorial kicker, single accent focal cell
            <FlatList
              data={Array.from({ length: pickerBook.chapters }, (_, i) => i + 1)}
              keyExtractor={(item) => String(item)}
              numColumns={5}
              columnWrapperStyle={styles.chapterRow}
              contentContainerStyle={styles.chapterGrid}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                <View style={styles.chapterIntro}>
                  <Text style={[styles.chapterIntroMeta, { color: colors.textSecondary }]}>
                    {pickerBook.chapters} {pickerBook.chapters === 1 ? 'chapter' : 'chapters'}
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const isCurrent = pickerBook.id === bookId && item === chapter;
                return (
                  <Pressable
                    onPress={() => pickChapter(pickerBook, item)}
                    style={({ pressed }) => [
                      styles.chapterCell,
                      {
                        width: chapterCellSize,
                        height: chapterCellSize,
                        backgroundColor: isCurrent ? colors.accent : colors.surface,
                        borderColor: isCurrent ? colors.accent : colors.tabBarBorder,
                        opacity: pressed ? 0.7 : 1,
                      },
                      isCurrent && {
                        shadowColor: colors.accent,
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.3,
                        shadowRadius: 8,
                        elevation: 4,
                      },
                    ]}
                  >
                    <Text style={[styles.chapterCellText, { color: isCurrent ? colors.background : colors.text }]}>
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
                onPress={explainChapter}
                style={({ pressed }) => [styles.moreMenuItem, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="book-outline" size={19} color={colors.accent} />
                <Text style={[styles.moreMenuItemText, { color: colors.text }]}>Explain chapter</Text>
              </Pressable>
              <View style={[styles.moreMenuDivider, { backgroundColor: colors.tabBarBorder }]} />
              <Pressable
                onPress={startReflection}
                style={({ pressed }) => [styles.moreMenuItem, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="heart-outline" size={17} color={colors.accent} />
                <Text style={[styles.moreMenuItemText, { color: colors.text }]}>Reflect</Text>
              </Pressable>
              <View style={[styles.moreMenuDivider, { backgroundColor: colors.tabBarBorder }]} />
              <Pressable
                onPress={openCustomizeSheet}
                style={({ pressed }) => [styles.moreMenuItem, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="options-outline" size={17} color={colors.accent} />
                <Text style={[styles.moreMenuItemText, { color: colors.text }]}>Customize page</Text>
              </Pressable>
            </BlurView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Reader customization sheet ── */}
      <ReaderCustomizeSheet
        visible={customizeVisible}
        settings={readerSettings}
        colors={colors}
        bottomInset={insets.bottom}
        typography={readerTypography}
        onUpdate={setReaderSettings}
        onReset={resetReaderSettings}
        onClose={closeCustomizeSheet}
      />

      {/* ── Note modal ── */}
      <Modal
        visible={noteModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeNoteModal}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <Pressable
              onPress={closeNoteModal}
              hitSlop={10}
              accessibilityLabel="Close"
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="close" size={22} color={colors.accent} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]} numberOfLines={1}>
              {bookName} {chapter}:{noteVerseNum}
            </Text>
            <Pressable
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
                } else if (existingNoteForVerse) {
                  // Cleared an existing note → deleting it is the change being confirmed.
                  deleteNote(existingNoteForVerse.id);
                }
                closeNoteModal();
              }}
              hitSlop={10}
              disabled={!noteDirty}
              style={({ pressed }) => [
                styles.pickerIconBtn,
                { backgroundColor: colors.accentSubtle, opacity: !noteDirty ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
            </Pressable>
          </View>

          {/* Verse */}
          <Text style={[styles.noteSectionLabel, { color: colors.accent }]}>Verse</Text>
          <Text style={[styles.noteVerseText, { color: colors.text }]} numberOfLines={5}>
            {verses.find(v => v.verse === noteVerseNum)?.text.trim()}
          </Text>

          {/* Note input — elevated writing card (the focal object) */}
          <Text style={[styles.noteSectionLabel, { color: colors.accent }]}>Your note</Text>
          <View style={[styles.noteInputCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder, shadowColor: colors.text }]}>
            <TextInput
              style={[styles.noteInput, { color: colors.text }]}
              placeholder="Write your reflection…"
              placeholderTextColor={colors.textSecondary}
              value={noteDraftText}
              onChangeText={setNoteDraftText}
              multiline
              autoFocus
              textAlignVertical="top"
            />
          </View>
        </View>
      </Modal>

      {/* ── Reflection modal ── */}
      <Modal
        visible={reflectVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeReflectModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalContainer, { backgroundColor: colors.background }]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.tabBarBorder }]}>
            <Pressable
              onPress={closeReflectModal}
              hitSlop={10}
              style={({ pressed }) => [styles.pickerIconBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="close" size={22} color={colors.accent} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: 'SourceSerif4_600SemiBold', fontSize: 18 }]} numberOfLines={1}>Reflect</Text>
            {/* Spacer keeps the title centered; saving happens at the close, not here. */}
            <View style={styles.pickerIconBtn} />
          </View>

          {reflectLoading ? (
            <View style={styles.reflectLoading}>
              <Text style={[styles.reflectLoadingMark, { color: colors.text }]}>Selah.</Text>
              <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 18 }} />
              <Text style={[styles.aiStateText, { color: colors.textSecondary }]}>
                {reflectTurns.length === 0 ? 'Finding where this passage meets you…' : 'Sitting with what you wrote…'}
              </Text>
            </View>
          ) : reflectError ? (
            <View style={[styles.centered, { paddingHorizontal: 24 }]}>
              <View style={[styles.aiErrorBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                <Ionicons name="alert-circle-outline" size={30} color={colors.textSecondary} />
                <Text style={[styles.errorText, { color: colors.text }]}>{reflectError}</Text>
                <Pressable
                  onPress={startReflection}
                  style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}
                >
                  <Text style={[styles.retryLabel, { color: colors.accent }]}>Try again</Text>
                </Pressable>
              </View>
            </View>
          ) : currentReflectTurn ? (
            <ScrollView
              contentContainerStyle={[styles.reflectBody, { paddingBottom: insets.bottom + 28 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.reflectReference, { color: colors.accent }]}>
                {bookName} {chapter} · {translation.toUpperCase()}
              </Text>

              {reflectLastAnswer.trim() ? (
                <View style={[styles.reflectEcho, { borderLeftColor: colors.accent + '40' }]}>
                  <Text style={[styles.reflectEchoText, { color: colors.textSecondary }]}>“{reflectLastAnswer.trim()}”</Text>
                </View>
              ) : null}

              {reflectIsOpening ? (
                <Text style={[styles.reflectKicker, { color: colors.accent }]}>NOTICE</Text>
              ) : null}

              <Text style={[styles.reflectReflection, { color: colors.text }]}>{currentReflectTurn.reflection}</Text>

              {currentReflectTurn.verse ? (
                <>
                  {reflectIsClosing ? (
                    <Text style={[styles.reflectKicker, { color: colors.accent, marginTop: 6 }]}>CARRY THIS</Text>
                  ) : null}
                  <Text style={[styles.reflectVerse, { color: colors.text }]}>“{currentReflectTurn.verse}”</Text>
                  {currentReflectTurn.verseRef ? (
                    <Text style={[styles.reflectVerseRef, { color: colors.textSecondary }]}>{currentReflectTurn.verseRef}</Text>
                  ) : null}
                </>
              ) : null}

              {reflectIsClosing ? (
                <Pressable
                  onPress={saveAndCloseReflection}
                  style={({ pressed }) => [styles.reflectAmenButton, { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 }]}
                >
                  <Text style={[styles.reflectAmenText, { color: colors.surface }]}>Amen</Text>
                </Pressable>
              ) : (
                <>
                  <Text style={[styles.reflectPrompt, { color: colors.text }]}>{currentReflectTurn.question}</Text>
                  <TextInput
                    style={[
                      styles.reflectInput,
                      { color: colors.text, backgroundColor: colors.surface, borderColor: colors.tabBarBorder },
                    ]}
                    placeholder="Say it in your own words…"
                    placeholderTextColor={colors.textSecondary}
                    value={reflectDraft}
                    onChangeText={setReflectDraft}
                    multiline
                    textAlignVertical="top"
                  />
                  <View style={styles.reflectFooter}>
                    <Pressable
                      onPress={() => advanceReflection(null)}
                      style={({ pressed }) => [
                        styles.reflectSecondaryButton,
                        { borderColor: colors.accent + '55', opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <Text style={[styles.reflectSecondaryText, { color: colors.accent }]}>I’ll just sit</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => advanceReflection(reflectDraft)}
                      disabled={!canAdvanceReflection}
                      style={({ pressed }) => [
                        styles.reflectPrimaryButton,
                        { backgroundColor: colors.accentSubtle, opacity: !canAdvanceReflection ? 0.4 : pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Text style={[styles.reflectPrimaryText, { color: colors.accent }]}>Continue</Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.accent} />
                    </Pressable>
                  </View>
                </>
              )}
            </ScrollView>
          ) : null}
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Translation picker modal ── */}
      <Modal
        visible={translationPickerVisible}
        animationType="fade"
        transparent
        onRequestClose={() => {
          setTranslationPickerVisible(false);
          setShowMoreTranslations(false);
        }}
      >
        <Pressable
          style={styles.overlay}
          onPress={() => {
            setTranslationPickerVisible(false);
            setShowMoreTranslations(false);
          }}
        >
          <View style={[styles.translationSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.translationSheetTitle, { color: colors.textSecondary }]}>
              BIBLE VERSION
            </Text>
            {visibleTranslations.map(({ label, value, name, description }) => {
              const active = translation === value;
              const available = !bookMeta || translationSupportsBook(value, bookMeta);
              return (
                <Pressable
                  key={value}
                  onPress={() => {
                    if (!available) return;
                    setTranslation(value);
                    setTranslationPickerVisible(false);
                    setShowMoreTranslations(false);
                  }}
                  style={({ pressed }) => [
                    styles.translationRow,
                    { opacity: !available ? 0.38 : pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={styles.translationRowText}>
                    <Text style={[styles.translationRowLabel, { color: active ? colors.accent : colors.text }]}>
                      {label}
                    </Text>
                    <Text style={[styles.translationRowName, { color: colors.textSecondary }]} numberOfLines={1}>
                      {available ? description : `${name} · New Testament only`}
                    </Text>
                  </View>
                  {active && available && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                </Pressable>
              );
            })}
            {!showMoreTranslations && hasHiddenTranslations(APP_TRANSLATIONS) && (
              <Pressable
                onPress={() => setShowMoreTranslations(true)}
                style={({ pressed }) => [
                  styles.showMoreTranslationsRow,
                  { borderTopColor: colors.tabBarBorder, opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Text style={[styles.showMoreTranslationsText, { color: colors.accent }]}>Show more translations</Text>
                <Ionicons name="chevron-down" size={15} color={colors.accent} />
              </Pressable>
            )}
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
    fontFamily: 'Newsreader_600SemiBold',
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
  moreMenuDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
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
  sheetOverlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.26)',
    justifyContent: 'flex-end',
  },
  readerSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 20,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 14,
  },
  readerSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  readerSheetKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  readerSheetTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontFamily: 'SourceSerif4_600SemiBold',
    marginTop: 2,
  },
  readerPreview: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
  },
  readerPreviewRef: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  readerPreviewText: {
    marginBottom: 0,
  },
  readerControls: {
    gap: 14,
  },
  readerControlBlock: {
    gap: 8,
  },
  readerControlLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    minHeight: 42,
  },
  segmentedItem: {
    flex: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentedText: {
    fontSize: 13,
    fontWeight: '700',
  },
  readerStepperRow: {
    minHeight: 54,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  readerStepperRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  readerStepButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readerStepperValue: {
    minWidth: 86,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  readerReset: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  readerResetText: {
    fontSize: 13,
    fontWeight: '700',
  },

  // ── Passage ──
  passage: {
    // No horizontal inset here: rows are full-width so the note dot's tap target
    // can live in the right margin. The reading inset is on `verseContent`.
  },
  verseContent: {
    position: 'relative',
    marginHorizontal: 22,
  },
  noteHit: {
    position: 'absolute',
    // 44pt tap target centered on the dot. Anchored to the full-width row's right
    // edge (= screen edge); right:-5 lands the dot in the right margin ~1.5pt
    // clear of the text edge, with the box poking ~5pt off-screen.
    right: -5,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  verseWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // NOT 'baseline'. Every word cell shares one lineHeight, so a wrapped line's
    // height is exactly that lineHeight — UNLESS baseline alignment mixes the
    // smaller verse-number cell (fontSize ~0.55x, same lineHeight) onto line 1:
    // baseline-aligning a small box against the big word boxes makes it hang
    // past the shared baseline and inflates only the first line, so the gap
    // above line 2 reads larger than every gap below it. flex-start keeps all
    // boxes the same height (uniform gaps) and matches the highlight band's
    // "tops aligned" assumption.
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  verseNumber: {
    fontFamily: 'Newsreader_600SemiBold',
    marginRight: 5,
  },
  // One cell per word; the trailing space lives inside the cell so neighbouring
  // cells touch and their decoration layers form one continuous stroke per line.
  wordCell: {
    position: 'relative',
  },
  wordDecor: {
    position: 'absolute',
    // Extend each cell's band past its edges by the corner radius so adjacent
    // (opaque) bands overlap and cover each other's rounded corners — only the
    // genuine first/last word on a line keeps a rounded, padded end. overflow
    // hidden keeps the child underline clipped to the rounded shape.
    left: -5,
    right: -5,
    borderRadius: 5,
    overflow: 'hidden',
  },
  wordUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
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
    // No horizontal inset: VerseRow self-insets via `verseContent`, and the
    // "Read full chapter" button is alignSelf:'center'.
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
    // marginHorizontal preserves the previous inset now that the list container
    // is full-width (it used to come from the container's paddingHorizontal).
    marginHorizontal: 22,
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
  navCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  navReflectBtn: {
    minHeight: 32,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navReflectText: {
    fontSize: 13,
    fontWeight: '600',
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
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },

  // ── Book picker header buttons (circular, icon-only) ──
  pickerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── AI explanation modal ──
  aiBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 14,
  },
  aiHero: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  aiKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  aiReference: {
    fontSize: 24,
    lineHeight: 30,
    textAlign: 'center',
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  aiPreview: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: 'SourceSerif4_400Regular',
  },
  aiScripturePreview: {
    fontFamily: 'SourceSerif4_400Regular',
  },
  aiState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    gap: 12,
  },
  aiStateText: {
    fontSize: 14,
    lineHeight: 20,
  },
  aiErrorBox: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  aiSections: {
    gap: 12,
  },
  aiSectionCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 8,
  },
  aiSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  aiSectionText: {
    fontSize: 17,
    lineHeight: 27,
    fontFamily: 'SourceSerif4_400Regular',
  },
  // Space between paragraphs of the warm reading inside its single card.
  aiReadingSpacer: {
    marginTop: 12,
  },
  // The Reading ⇄ Study view toggle — a quiet outlined pill under the explanation.
  aiViewToggle: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 2,
  },
  aiViewToggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  aiAskButton: {
    marginTop: 6,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  aiAskButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  aiChatBox: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  aiChatTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  aiChatHint: {
    fontSize: 14,
    lineHeight: 20,
  },
  aiChatMessages: {
    gap: 10,
  },
  aiChatBubble: {
    maxWidth: '88%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  aiChatBubbleUser: {
    borderBottomRightRadius: 5,
  },
  aiChatBubbleAssistant: {
    borderBottomLeftRadius: 5,
  },
  aiChatBubbleText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  aiChatError: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  aiChatInputRow: {
    minHeight: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 14,
    paddingRight: 5,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  aiChatInput: {
    flex: 1,
    maxHeight: 96,
    fontSize: 15,
    lineHeight: 21,
    paddingTop: 7,
    paddingBottom: 7,
    fontFamily: 'SourceSerif4_400Regular',
  },
  aiChatSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Reflection modal ──
  reflectBody: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  reflectReference: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  reflectCard: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 32,
    paddingHorizontal: 26,
    alignItems: 'center',
    // Soft warm lift — the Scripture is the one elevated focal object.
    shadowColor: '#C4834A',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
  reflectEchoText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15.5,
    lineHeight: 23,
    textAlign: 'center',
    marginBottom: 16,
  },
  reflectReflection: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18,
    lineHeight: 28,
    textAlign: 'center',
  },
  reflectDivider: {
    width: 30,
    height: 1,
    borderRadius: 1,
    marginVertical: 22,
  },
  reflectKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginBottom: 12,
  },
  reflectVerse: {
    fontFamily: 'Newsreader_500Medium_Italic',
    fontSize: 25,
    lineHeight: 36,
    textAlign: 'center',
  },
  reflectVerseRef: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginTop: 12,
  },
  reflectPrompt: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 21,
    lineHeight: 30,
    textAlign: 'center',
    marginTop: 30,
    marginBottom: 18,
    paddingHorizontal: 6,
  },
  reflectInput: {
    minHeight: 120,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    lineHeight: 25,
    fontFamily: 'Newsreader_400Regular',
  },
  reflectFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
  },
  reflectJustSit: {
    paddingVertical: 15,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectJustSitText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  reflectPrimaryButton: {
    flex: 1,
    minHeight: 54,
    borderRadius: 999,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  reflectPrimaryText: {
    fontSize: 16,
    fontWeight: '700',
  },
  reflectLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  reflectLoadingMark: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 34,
  },
  reflectAmenButton: {
    marginTop: 28,
    minHeight: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectAmenText: {
    fontFamily: 'SourceSerif4_600SemiBold',
    fontSize: 16,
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
    fontSize: 16.5,
    fontFamily: 'SourceSerif4_400Regular',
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

  // ── Recent history in modal ──
  historyRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
  },
  historyClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 24,
    paddingVertical: 10,
  },
  historyClearText: {
    fontSize: 14,
    fontWeight: '500',
  },
  historyEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 44,
    paddingBottom: 80,
    gap: 6,
  },
  historyEmptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  historyEmptyTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  historyEmptySub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },

  // ── Chapter grid in modal ──
  chapterGrid: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 8,
  },
  chapterRow: {
    gap: 8,
  },
  chapterIntro: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 16,
    gap: 3,
  },
  chapterIntroMeta: {
    fontSize: 13,
    fontFamily: 'SourceSerif4_400Regular',
  },
  chapterCell: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterCellText: {
    fontSize: 17,
    fontFamily: 'SourceSerif4_600SemiBold',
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
    gap: 12,
  },
  translationRowText: {
    flex: 1,
  },
  translationRowLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  translationRowName: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  showMoreTranslationsRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  showMoreTranslationsText: {
    fontSize: 14,
    fontWeight: '700',
  },

  // ── Note modal ──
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
  noteInputCard: {
    flex: 1,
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
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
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
