import { useNotificationPrime, useNotificationPrimeOnDismiss } from '@/lib/notifications/NotificationPrimeProvider';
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
  Platform,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  useWindowDimensions,
  useColorScheme,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import JourneyReadingButton from '@/components/ui/JourneyReadingButton';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import ReAnimated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedRef,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useModalKeyboardLift, usePinScrollToEnd } from '@/lib/keyboardPad';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '@/constants/Colors';
import WrapText, { type WrapSegment } from '@/components/WrapText';
import {
  BIBLE_TRANSLATIONS,
  BIBLE_BOOKS,
  adjacentChapter,
  OLD_TESTAMENT,
  NEW_TESTAMENT,
  getVisibleTranslations,
  hasHiddenTranslations,
  isStructuredTranslation,
} from '@/constants/BibleBooks';
import type { BibleBook, Translation } from '@/constants/BibleBooks';
import { ChapterUnavailableError, fetchChapter, getCachedChapter, hasCachedChapter } from '@/lib/bibleApi';
import type { BibleVerse, ChapterBlock } from '@/lib/bibleApi';
import { useBibleReaderLocation } from '@/lib/useBibleReaderLocation';
import { useReadingHistory } from '@/lib/useReadingHistory';
import { useTranslation } from '@/lib/useTranslation';
import {
  useBibleReaderSettings,
  type BibleReaderFont,
  type BibleReaderLayout,
  type BibleReaderSettings,
} from '@/lib/useBibleReaderSettings';
import { buildReaderBlocks, sliceReaderBlocks, type HeadingLevel, type ReaderBlock, type ReaderRun } from '@/lib/readerParagraphs';
import { useLibrary } from '@/lib/useLibrary';
import { NativeTabBar } from '@/modules/liquid-glass';
import { searchVerses } from '@/lib/bibleSearch';
import type { SearchResult } from '@/lib/bibleSearch';
import { assertAiInputAllowed } from '@/lib/aiGuard';
import { track } from '@/lib/analytics';
import { explainBiblePassage, generateReflectionTurn, type BibleChatMessage, type ReflectionExchange } from '@/lib/bibleExplain';
import ExplanationSheet from '@/components/ExplanationSheet';
import VerseMoreSheet, { type WidgetPlace } from '@/components/VerseMoreSheet';
import * as Clipboard from 'expo-clipboard';
import { quoteVerse } from '@/lib/quoteVerse';
import { writeWidgetChosenVerse } from '@/lib/localDataStore';
import { syncWidgets } from '@/lib/widgets/syncWidgets';
import { AccountUpsellModal } from '@/components/AccountUpsellModal';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { showAccountUpsell } from '@/lib/accountUpsell';
import { guestFeatureExhausted } from '@/lib/guestQuotaCache';
import type { ScriptureSourcePayload } from '@/lib/openRouterProxy';
import { consumeVerseTarget, peekVerseTarget, subscribeVerseTarget, type VerseTarget } from '@/lib/verseTarget';
import { useJourneyPosition } from '@/lib/useJourneyPosition';
import { consumeJourneyReading, isJourneyReadingChapter, journeyReadingRange, setJourneyReadingResult, type JourneyReadingSession } from '@/lib/journeyReading';
import { passageReadKey, type JourneyMark } from '@/lib/journey/types';
import { setAndroidTabBarVisible } from '@/lib/androidTabBarVisibility';
import {
  buildNoteVerseText,
  formatNoteVerseSelection,
  noteVerseNumbers,
} from '@/lib/noteVerseSelection';

const BOOK_SECTIONS = [
  { title: 'OLD TESTAMENT', data: OLD_TESTAMENT },
  { title: 'NEW TESTAMENT', data: NEW_TESTAMENT },
];

// Temporarily hides the Reflect feature. All of its code, state, the modal, the
// helpers, and the server prompts are left fully intact — flipping this back to
// `true` restores both entry points (footer pill + more-menu item) and nothing
// else needs to change. Soft-disabled while we rethink what Reflect should be.
const REFLECT_ENABLED = false;

// The guided reflection asks this many adaptive questions before the AI offers
// its closing takeaway. The progress bar treats the takeaway as one more step.
const REFLECTION_QUESTION_TARGET = 3;

// Each reflection question names a verse ("verse 6" / "verses 6-9"); we match
// that reference to make it a tappable link that reveals the verse in place.
const VERSE_REF_RE = /verses?\s+\d+(?:\s*[-–]\s*\d+)?/gi;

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

const READER_LAYOUTS: { label: string; value: BibleReaderLayout }[] = [
  { label: 'Verses', value: 'verses' },
  { label: 'Paragraph', value: 'paragraph' },
];

const READER_FONTS: { label: string; value: BibleReaderFont }[] = [
  { label: 'Newsreader', value: 'newsreader' },
  { label: 'Serif', value: 'sourceSerif' },
  { label: 'System', value: 'system' },
];

type BibleColors = typeof Colors[keyof typeof Colors];

/** The passage the verse popup's More sheet acts on, captured when it opens. */
type VerseMoreTarget = {
  bookId: string;
  bookName: string;
  chapter: number;
  translation: Translation;
  translationLabel: string;
  verseCount: number;
  /** "John 3:16-17" or "John 3:3, 7" */
  reference: string;
  /** The selected verses, for the preview and Copy. */
  text: string;
  start: number;
  end: number;
  /** start..end whole, for the widget. */
  widgetText: string;
};
type ReaderTypography = { fontFamily?: string; fontSize: number; lineHeight: number };

type AiExplainRequest = {
  kind: 'chapter' | 'verse';
  reference: string;
  passageText: string;
  preview: string;
  source: ScriptureSourcePayload;
  // Structured form of the passage so the explanation can be saved to the
  // Library as an insight (SavedInsight.passages drives the detail view's
  // passage cards and its "Read" jump back into the reader).
  passages: SearchResult[];
};

function getReaderFontFamily(font: BibleReaderFont): string | undefined {
  if (font === 'sourceSerif') return 'SourceSerif4_400Regular';
  if (font === 'newsreader') return 'Newsreader_400Regular';
  return undefined;
}

// Verse text arrives with poetry line breaks as "\n"; the reader flows every
// verse as prose, so collapse them to single spaces.
function cleanVerseText(text: string) {
  return text.replace(/¶/g, ' ').trim().replace(/\s*\n\s*/g, ' ').replace(/ {2,}/g, ' ');
}

function getSpacingLabel(lineSpacing: number): string {
  if (lineSpacing <= 9) return 'Tight';
  if (lineSpacing >= 15) return 'Open';
  return 'Comfort';
}

// One decorated word cell (highlight band / selection underline / note rule).
// The band spans number + word, as in the verses layout; underlines start at
// the word. Underlines are siblings of the band, not inside it: the band is
// clipped to its own rounded box, which would cut off a rule that sits below
// the descenders. Cells butt edge-to-edge (each spans its word + trailing
// space), so the per-cell rules join into one line.
const DecoratedWordCell = React.memo(function DecoratedWordCell({
  style,
  number,
  numberStyle,
  word,
  wordStyle,
  onPress,
  bandTop,
  bandHeight,
  bandFill,
  bandRight,
  bandLeft,
  underline,
  underlineTop,
  accent,
  noteInk,
  noteDotSize,
}: {
  style?: StyleProp<ViewStyle>;
  number: string | null;
  numberStyle: StyleProp<TextStyle>;
  word: string;
  wordStyle: StyleProp<TextStyle>;
  onPress?: () => void;
  bandTop: number;
  bandHeight: number;
  bandFill: string | null;
  bandRight?: number;
  bandLeft?: number;
  underline: 'solid' | 'dotted' | null;
  underlineTop: number;
  accent: string;
  noteInk: string;
  noteDotSize: number;
}) {
  // The dotted rule needs the cell's x in the row (and, for a numbered cell,
  // the number's width) so its dots snap to one row-wide grid — a pattern
  // that restarted at every word's left edge lands unevenly at the joins.
  const [box, setBox] = useState<{ x: number; width: number } | null>(null);
  const [numberWidth, setNumberWidth] = useState(0);
  const measure = underline === 'dotted';
  const inset = number ? numberWidth : 0;
  return (
    <View
      style={[styles.wordCell, number ? styles.numberedCell : null, style]}
      onLayout={measure ? e => setBox({ x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }) : undefined}
    >
      <View
        pointerEvents="none"
        style={[
          styles.wordDecor,
          { top: bandTop, height: bandHeight, backgroundColor: bandFill || 'transparent' },
          bandRight !== undefined ? { right: bandRight } : null,
          bandLeft !== undefined ? { left: bandLeft } : null,
        ]}
      />
      {underline === 'solid' ? (
        <View pointerEvents="none" style={[styles.wordUnderline, { top: underlineTop, left: inset, backgroundColor: accent }]} />
      ) : underline === 'dotted' && box ? (
        <NoteRule x={box.x + inset} width={box.width - inset} top={underlineTop} left={inset} color={noteInk} size={noteDotSize} />
      ) : null}
      {number ? (
        <Text onPress={onPress} suppressHighlighting style={wordStyle}>
          <Text style={numberStyle} onLayout={measure ? e => setNumberWidth(e.nativeEvent.layout.width) : undefined}>
            {number}
          </Text>
        </Text>
      ) : null}
      <Text onPress={onPress} suppressHighlighting style={wordStyle}>
        {word}
      </Text>
    </View>
  );
});

// The dotted note rule under one cell: round dots on a fixed 4pt grid measured
// from the ROW's left edge (`x` is the cell's offset), so neighbouring cells'
// dots continue the same rhythm across the join. Each cell draws exactly the
// dots whose centres fall inside it, as one path, in an SVG padded on both
// sides so a dot at the join isn't half-clipped by its own cell.
const NOTE_DOT_PERIOD = 4;
const NOTE_RULE_PAD = 2;
function NoteRule({ x, width, top, left, color, size }: { x: number; width: number; top: number; left: number; color: string; size: number }) {
  if (width <= 0) return null;
  const first = (NOTE_DOT_PERIOD - (x % NOTE_DOT_PERIOD)) % NOTE_DOT_PERIOD;
  const r = size / 2;
  const segments: string[] = [];
  for (let t = first; t < width; t += NOTE_DOT_PERIOD) {
    segments.push(`M${(t + NOTE_RULE_PAD).toFixed(2)} ${r}h0.01`);
  }
  if (segments.length === 0) return null;
  return (
    <Svg
      pointerEvents="none"
      width={width + NOTE_RULE_PAD * 2}
      height={size}
      style={{ position: 'absolute', top, left: left - NOTE_RULE_PAD }}
    >
      <Path d={segments.join(' ')} stroke={color} strokeWidth={size} strokeLinecap="round" />
    </Svg>
  );
}

// A journey mark lights one phrase of a verse. The phrase is matched against
// the verse's words with punctuation and case stripped, so it survives a
// translation's commas and quote marks; wording that differs outright simply
// finds no match, and the mark's note still renders beneath the verse.
// A cell like "doctor—sick" holds two words joined by a dash, so cells are
// split into sub-tokens for matching and the match maps back to cell indices.
// `phrase` may list alternatives separated by "|" (one per translation's
// wording, e.g. "praying|pray continually"); the first that matches wins.
function findPhraseRange(words: string[], phrase: string): [number, number] | null {
  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
  const tokens: { t: string; cell: number }[] = [];
  words.forEach((w, cell) => {
    for (const part of w.split(/[—–-]/)) {
      const t = norm(part);
      if (t) tokens.push({ t, cell });
    }
  });
  for (const alt of phrase.split('|')) {
    const target = alt.split(/\s+/).map(norm).filter(Boolean);
    if (target.length === 0) continue;
    for (let i = 0; i + target.length <= tokens.length; i++) {
      let ok = true;
      for (let j = 0; j < target.length; j++) {
        if (tokens[i + j].t !== target[j]) { ok = false; break; }
      }
      if (ok) return [tokens[i].cell, tokens[i + target.length - 1].cell];
    }
  }
  return null;
}

// The plan's gilt: the journey day's ink, so a mark reads as the plan's hand
// and not as one of the reader's own highlight colors.
function journeyGilt(colors: BibleColors): { ink: string; fill: string } {
  const ink = colors.journeyGilt;
  const a = colors === Colors.light ? 0.26 : 0.3;
  const [r, g, b] = parseHex(ink);
  const [br, bg, bb] = parseHex(colors.background);
  const mix = (c: number, bgc: number) => Math.round(c * a + bgc * (1 - a));
  return { ink, fill: `rgb(${mix(r, br)}, ${mix(g, bg)}, ${mix(b, bb)})` };
}

// The plan's line beneath a marked verse: the reader's own serif, upright and
// a step smaller, in gilt, set in from the reading inset like the verse itself
// with a short gilt dash so it reads as the plan speaking, not as Scripture.
// (Small italic was tried first and was hard to read.)
function MarkNote({ note, ink, typography, indent = 0 }: { note: string; ink: string; typography: ReaderTypography; indent?: number }) {
  const fontSize = Math.round(typography.fontSize * 0.86);
  const lineHeight = Math.round(fontSize * 1.5);
  return (
    <View style={[styles.markNote, { marginLeft: 22 + indent }]}>
      <View style={[styles.markDash, { backgroundColor: ink, marginTop: Math.round(lineHeight / 2) - 1 }]} />
      <WrapText
        text={note}
        style={{ fontFamily: typography.fontFamily, color: ink, fontSize, lineHeight, flex: 1 }}
      />
    </View>
  );
}

// The number + word cells of ONE verse, shared by both layouts. In the
// 'verses' layout the enclosing VerseRow is the Pressable and the number is
// its own cell at the row's start. In the 'paragraph' layout (`inline`) many
// verses share one wrap row, so: each cell carries its own onPress (Text's
// native onPress — no wrapper views); the number is nested INTO the first
// word's <Text> so it can never be orphaned at a line end with its verse
// starting on the next line; and the last word keeps a trailing space so the
// next verse's number doesn't butt against it.
function VerseCells({
  verseNumber,
  showNumber = true,
  cleanText,
  isSelected,
  highlightColor,
  colors,
  typography,
  textStyle,
  onPressVerse,
  inline,
  noted = false,
  markRanges = null,
  markFill = null,
}: {
  verseNumber: number;
  // Inline only: a verse's later runs (poetry lines, a paragraph resumed after
  // a heading) repeat the verse without repeating its number.
  showNumber?: boolean;
  cleanText: string;
  isSelected: boolean;
  highlightColor: string | null;
  colors: BibleColors;
  typography: ReaderTypography;
  textStyle?: StyleProp<TextStyle>;
  onPressVerse?: (verse: number) => void;
  inline: boolean;
  // The verse is covered by a saved note: its words carry a dotted accent
  // underline (the reader's "there is a note on this text" mark, distinct from
  // the solid selection underline) so the noted span is legible even when the
  // verse shares a line with its neighbours in the paragraph layout.
  noted?: boolean;
  // Journey marks' phrases, as word-index ranges into cleanText: those words
  // get the plan's gilt band (it wins over a reader highlight on the same words).
  markRanges?: [number, number][] | null;
  markFill?: string | null;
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
  // A verse only needs the per-word wrapper <View>s (which host the absolutely
  // positioned highlight band / underline) when it actually carries a highlight
  // or is selected. The overwhelming majority of verses are neither, so for them
  // we render the number + each word as a BARE <Text> and skip the wrappers —
  // halving this verse's native view count. Fewer views is the main lever on the
  // reader's scroll cost.
  const ranges = markRanges && markRanges.length > 0 ? markRanges : null;
  const decorated = bandFill !== null || isSelected || noted || ranges !== null;
  const inMark = (i: number) => ranges !== null && ranges.some(r => i >= r[0] && i <= r[1]);
  const cellFill = (i: number) => (inMark(i) && markFill ? markFill : bandFill);
  // The mark's last word (when it isn't the verse's last word) still carries
  // its trailing space inside the cell, and the band overhangs 5pt beyond it —
  // enough to reach the next word's first letter. Pull that band back to end
  // just past the word's own glyphs. Symmetrically, the first word's band
  // only needs a 2pt lead-in, not the full overlap allowance.
  const markEnds = (i: number) => ranges !== null && ranges.some(r => i === r[1]) && !isLastWord(i) && !bandFill;
  const markStarts = (i: number) => ranges !== null && ranges.some(r => i === r[0]) && !bandFill;
  // Underlines sit clear BELOW the descenders (g, p, y bottom out near
  // 1.2em from the font box's top), not through them.
  const underlineTop = leadingHalf + fontSize * 1.22;
  // The number cell and the word cells share one lineHeight and the row is
  // flex-start aligned, so all cells are the same height with their tops level.
  // The number's band therefore uses the SAME top as the word bands — any nudge
  // would step it off the line. (A -2.5 nudge used to compensate for the old
  // baseline alignment, which shifted the number cell down; flex-start doesn't.)
  const numberBandTop = bandTop;
  const onPress = onPressVerse ? () => onPressVerse(verseNumber) : undefined;
  // Every word carries its trailing space INSIDE its <Text> (so neighbouring
  // cells touch and their decoration joins) — except the verse's last word.
  // Inline, that space used to live in the last cell too, so its highlight band
  // (which already overhangs by 5pt) reached across it onto the NEXT verse's
  // number. The gap is now a margin on the last cell: outside the band, same
  // width for wrapping, and it simply hangs if the word ends a line.
  const isLastWord = (i: number) => i === words.length - 1;
  const wordText = (word: string, i: number) => (isLastWord(i) ? word : `${word} `);
  const spaceWidth = Math.round(fontSize * 0.25);
  const lastWordGap = (i: number) => (inline && isLastWord(i) ? { marginRight: spaceWidth } : null);
  const numberStyle = [
    styles.verseNumber,
    { color: colors.accent, fontSize: verseNumberSize, lineHeight: typography.lineHeight },
  ];
  // Inline: the number rides inside word 0's <Text> (a nested span); a thin
  // space + space stands in for the standalone cell's 5pt marginRight.
  const wordContent = (word: string, i: number) =>
    inline && showNumber && i === 0 ? (
      <>
        <Text style={numberStyle}>{`${verseNumber}\u2009 `}</Text>
        {wordText(word, i)}
      </>
    ) : (
      wordText(word, i)
    );

  if (decorated) {
    return (
      <>
        {inline ? null : (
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
            <Text onPress={onPress} suppressHighlighting style={numberStyle}>
              {verseNumber}
            </Text>
          </View>
        )}
        {words.map((word, i) => (
          <DecoratedWordCell
            key={i}
            style={lastWordGap(i)}
            // Inline first word: the number stays glued to its word (one flex
            // item, so it can't orphan at a line end) but is rendered in its
            // OWN <Text> beside the word rather than nested in it, so the
            // underline can start at the word. The number rides inside a
            // word-sized <Text> so its baseline lands exactly where the nested
            // span's does — the verse doesn't shift when it gets decorated.
            number={inline && showNumber && i === 0 ? `${verseNumber}\u2009 ` : null}
            numberStyle={numberStyle}
            word={wordText(word, i)}
            wordStyle={[{ color: colors.text }, typography, textStyle]}
            onPress={onPress}
            bandTop={bandTop}
            bandHeight={bandHeight}
            bandFill={cellFill(i)}
            // The last inline word's band stops short of the gap before the
            // next verse's number; a mark's last word stops at its glyphs.
            bandRight={markEnds(i) ? spaceWidth - 2 : inline && isLastWord(i) ? -2 : undefined}
            bandLeft={markStarts(i) ? -2 : undefined}
            underline={isSelected ? 'solid' : noted ? 'dotted' : null}
            underlineTop={underlineTop}
            accent={colors.accent}
            noteInk={colors.noteRule}
            // Thin dots on cream need more mass than on near-black.
            noteDotSize={colors === Colors.light ? 2.25 : 1.75}
          />
        ))}
      </>
    );
  }

  // Undecorated fast path: no band/underline, so no wrapper <View>s.
  // Still one <Text> per word (the flex-wrap line-drop workaround), but
  // each is a bare flex child — ~half the views of the decorated path.
  return (
    <>
      {inline ? null : (
        <Text onPress={onPress} suppressHighlighting style={numberStyle}>
          {verseNumber}
        </Text>
      )}
      {words.map((word, i) => (
        <Text key={i} onPress={onPress} suppressHighlighting style={[{ color: colors.text }, typography, textStyle, lastWordGap(i)]}>
          {wordContent(word, i)}
        </Text>
      ))}
    </>
  );
}

// The reader's note mark: the same pencil-in-square the verse popup's "Note"
// action and the Library's Notes filter use, so the glyph already means
// "note" to the reader before they tap it. Dipped while pressed.
function NoteGlyph({ color, pressed }: { color: string; pressed: boolean }) {
  return (
    <View style={{ opacity: pressed ? 0.4 : 1, transform: [{ scale: pressed ? 0.85 : 1 }] }}>
      <Ionicons name="create-outline" size={15} color={color} />
    </View>
  );
}

// 'verses' layout: one verse per row, the whole row is the tap target.
const VerseRow = React.memo(function VerseRow({
  verse,
  cleanText,
  isSelected,
  highlightColor,
  hasNote,
  noted,
  colors,
  typography,
  onPress,
  onOpenNote,
  marks = null,
}: {
  verse: BibleVerse;
  cleanText: string;
  isSelected: boolean;
  highlightColor: string | null;
  // hasNote: a note STARTS on this verse (it gets the margin glyph);
  // noted: this verse lies inside a note's span (it gets the underline).
  hasNote: boolean;
  noted: boolean;
  colors: BibleColors;
  typography: ReaderTypography;
  onPress: (verse: number) => void;
  onOpenNote: (verse: number) => void;
  // The journey's marks on this verse, when the passage was opened from a day.
  marks?: JourneyMark[] | null;
}) {
  const gilt = marks && marks.length > 0 ? journeyGilt(colors) : null;
  const words = cleanText.split(' ');
  const markRanges = marks
    ? marks.map(m => (m.phrase ? findPhraseRange(words, m.phrase) : null)).filter((r): r is [number, number] => r !== null)
    : null;
  return (
    <Pressable onPress={() => onPress(verse.verse)}>
      {/* Full-bleed row. The reading inset lives on `verseContent`, not the list
          container, so each row spans the whole width — that lets the note dot's
          44pt tap target sit out in the right margin and still receive touches
          (a child outside its item's box does not get taps). */}
      <View>
        <View style={[styles.verseContent, styles.verseWrap]}>
          <VerseCells
            verseNumber={verse.verse}
            cleanText={cleanText}
            isSelected={isSelected}
            highlightColor={highlightColor}
            colors={colors}
            typography={typography}
            inline={false}
            noted={noted}
            markRanges={markRanges}
            markFill={gilt?.fill ?? null}
          />
        </View>
        {marks && gilt ? marks.map((m, i) => <MarkNote key={i} note={m.note} ink={gilt.ink} typography={typography} />) : null}
        {/* Note marker — the Library's note pencil, in the right margin (mirrors
            the left reading inset, just clear of the text so it never covers a
            glyph). The Pressable is a 44pt tap target centered on it, vertically
            centered on the first line, level with the verse number. */}
        {hasNote ? (
          <Pressable
            onPress={() => onOpenNote(verse.verse)}
            accessibilityLabel="Open note"
            style={[styles.noteHit, { top: typography.lineHeight / 2 - 22 }]}
          >
            {({ pressed }) => (
              <NoteGlyph color={colors.accent} pressed={pressed} />
            )}
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
});

// 'paragraph' layout: one block (prose paragraph or poetry line) = one row =
// one list item; its runs of verse text flow through ONE wrap row (see
// buildReaderBlocks for where blocks come from). Verse taps are per-cell
// (VerseCells.onPressVerse). A note has no "first line of the verse" to anchor
// a margin mark to once verses share lines, so it is marked IN the text: every
// verse the note covers carries the dotted note underline, and the Library's
// note pencil sits inline right after the span's last word (tap = open).
const ParagraphRow = React.memo(function ParagraphRow({
  kind,
  runs,
  indent,
  italic,
  gapAfter,
  selectedVerses,
  highlights,
  noteSpans,
  noteEnds,
  colors,
  typography,
  onPress,
  onOpenNote,
  marks,
}: {
  kind: 'prose' | 'poetry';
  runs: ReaderRun[];
  indent: number;
  italic: boolean;
  gapAfter: 'none' | 'small' | 'paragraph';
  selectedVerses: number[];
  highlights: Record<number, string>;
  noteSpans: ReadonlyMap<number, number>;
  noteEnds: ReadonlyMap<number, number>;
  colors: BibleColors;
  typography: ReaderTypography;
  onPress: (verse: number) => void;
  onOpenNote: (verse: number) => void;
  // Journey marks by verse; a mark's note lands under the block that holds
  // the verse's last run, so it sits beneath the text it points at.
  marks?: ReadonlyMap<number, JourneyMark[]>;
}) {
  const italicStyle = italic ? getReaderItalicStyle(typography.fontFamily) : undefined;
  const gilt = marks && marks.size > 0 ? journeyGilt(colors) : null;
  const markRangesFor = (run: ReaderRun) => {
    const ms = marks?.get(run.verse);
    if (!ms) return null;
    const words = cleanVerseText(run.text).split(' ');
    return ms.map(m => (m.phrase ? findPhraseRange(words, m.phrase) : null)).filter((r): r is [number, number] => r !== null);
  };
  const noteRuns = gilt ? runs.filter(run => run.isLast && marks!.has(run.verse)) : [];
  // Poetry is set in from the prose margin as a whole (~1em, as YouVersion /
  // bible.com do), each deeper level a further step, and every line hangs: a
  // wrapped continuation is indented past the line's own start, so a long
  // line reads as one line rather than a new one.
  const em = typography.fontSize;
  const hang = Math.round(em * 0.9);
  const poetryInset = kind === 'poetry' ? Math.round(em * 1.0) + hang : 0;
  const marginBottom = gapAfter === 'paragraph' ? 16 : gapAfter === 'small' ? 4 : 0;
  return (
    <View style={{ marginBottom }}>
    <View
      style={[
        styles.verseContent,
        styles.verseWrap,
        { marginLeft: 22 + indent * Math.round(em * 1.1) + poetryInset },
      ]}
    >
      {kind === 'poetry' ? (
        // Hanging indent: pull the first line back by the hang amount. A
        // negative marginLeft on the FIRST cell shifts only line one; wrapped
        // lines start at the row's (inset) left edge.
        <View style={{ width: 0, marginLeft: -hang }} />
      ) : null}
      {runs.map((run, i) => (
        <React.Fragment key={`${run.verse}-${i}`}>
          <VerseCells
            verseNumber={run.verse}
            showNumber={run.showNumber}
            cleanText={cleanVerseText(run.text)}
            isSelected={selectedVerses.includes(run.verse)}
            highlightColor={highlights[run.verse] ?? null}
            colors={colors}
            typography={typography}
            textStyle={italicStyle}
            onPressVerse={onPress}
            inline
            noted={noteSpans.has(run.verse)}
            markRanges={markRangesFor(run)}
            markFill={gilt?.fill ?? null}
          />
          {run.isLast && noteEnds.has(run.verse) ? (
            <Pressable
              onPress={() => onOpenNote(noteEnds.get(run.verse)!)}
              accessibilityLabel="Open note"
              hitSlop={10}
              style={[styles.inlineNoteHit, { height: typography.lineHeight }]}
            >
              {({ pressed }) => <NoteGlyph color={colors.accent} pressed={pressed} />}
            </Pressable>
          ) : null}
        </React.Fragment>
      ))}
    </View>
    {noteRuns.flatMap(run =>
      marks!.get(run.verse)!.map((m, i) => (
        <MarkNote key={`m${run.verse}-${i}`} note={m.note} ink={gilt!.ink} typography={typography} indent={indent * Math.round(em * 1.1)} />
      )),
    )}
    </View>
  );
});

// Section heading in the paragraph layout (NIV/NLT carry these; public-domain
// texts don't). Same serif as the text, semibold, a step smaller; a `ref`
// (parallel-passage line under a heading) is small italic secondary.
function HeadingRow({
  level,
  text,
  attached,
  colors,
  typography,
}: {
  level: HeadingLevel;
  text: string;
  attached: boolean;
  colors: BibleColors;
  typography: ReaderTypography;
}) {
  const base = typography.fontSize;
  if (level === 'ref' || level === 'title') {
    const italicFamily = getReaderItalicStyle(typography.fontFamily);
    return (
      <View style={[styles.verseContent, attached ? styles.headingRefAttached : styles.headingRef]}>
        <WrapText
          text={text}
          style={[
            level === 'title'
              ? { fontSize: Math.round(base * 0.9), lineHeight: Math.round(base * 1.3), color: colors.text }
              : { fontSize: Math.round(base * 0.78), lineHeight: Math.round(base * 1.1), color: colors.textSecondary },
            italicFamily,
          ]}
        />
      </View>
    );
  }
  const size = level === 'major' ? Math.round(base * 1.05) : level === 'minor' ? Math.round(base * 0.8) : Math.round(base * 0.92);
  return (
    <View style={[styles.verseContent, level === 'major' ? styles.headingMajor : styles.heading]}>
      <WrapText
        text={text}
        style={{
          fontFamily: 'Newsreader_600SemiBold',
          fontSize: size,
          lineHeight: Math.round(size * 1.3),
          color: colors.text,
          ...(level === 'minor' ? { letterSpacing: 0.6, textTransform: 'uppercase' as const, color: colors.textSecondary } : null),
        }}
      />
    </View>
  );
}

// Italic for the reader's current font. Newsreader ships a real italic face;
// SourceSerif4 is loaded upright-only, so it (and the system font) synthesize.
function getReaderItalicStyle(fontFamily: string | undefined): TextStyle {
  if (fontFamily === 'Newsreader_400Regular') return { fontFamily: 'Newsreader_400Regular_Italic' };
  return { fontStyle: 'italic' };
}

function ReaderCustomizeSheet({
  visible,
  settings,
  layoutAvailable,
  colors,
  bottomInset,
  typography,
  onUpdate,
  onReset,
  onClose,
}: {
  visible: boolean;
  settings: BibleReaderSettings;
  // Paragraph layout needs the publisher's structure, which only the api.bible
  // translations (NLT / NIV / KJV) carry; the rest are verse-by-verse only.
  layoutAvailable: boolean;
  colors: BibleColors;
  bottomInset: number;
  typography: ReaderTypography;
  onUpdate: (updates: Partial<BibleReaderSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const lineHeight = settings.fontSize + settings.lineSpacing;
  const layout: BibleReaderLayout = layoutAvailable ? settings.layout : 'verses';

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
            <Text style={[styles.readerPreviewRef, { color: colors.accent }]}>John 1:1–2</Text>
            <ReaderPreviewText layout={layout} colors={colors} typography={typography} />
          </View>

          <View style={styles.readerControls}>
            {layoutAvailable ? (
              <ReaderSegmentedControl
                label="Layout"
                options={READER_LAYOUTS}
                value={settings.layout}
                colors={colors}
                onSelect={(next) => onUpdate({ layout: next })}
              />
            ) : (
              <View style={styles.readerControlBlock}>
                <Text style={[styles.readerControlLabel, { color: colors.textSecondary }]}>Layout</Text>
                <Text style={[styles.readerControlNote, { color: colors.textSecondary }]}>
                  Verse by verse. Paragraph layout is available in NLT, NIV and KJV.
                </Text>
              </View>
            )}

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

// Live preview of the layout choice: the same two verses either stacked one
// per line or flowing as prose, with the reader's inline verse numbers.
const PREVIEW_VERSES = [
  { verse: 1, text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
  { verse: 2, text: 'He was with God in the beginning.' },
];

function ReaderPreviewText({
  layout,
  colors,
  typography,
}: {
  layout: BibleReaderLayout;
  colors: BibleColors;
  typography: ReaderTypography;
}) {
  const numberStyle = {
    fontFamily: 'Newsreader_600SemiBold',
    color: colors.accent,
    fontSize: Math.max(10, Math.round(typography.fontSize * 0.55)),
  };
  const segmentsFor = (v: { verse: number; text: string }, trailing: boolean): WrapSegment[] => [
    { text: `${v.verse}\u2009 `, style: numberStyle },
    { text: trailing ? `${v.text} ` : v.text },
  ];
  if (layout === 'paragraph') {
    return (
      <WrapText
        segments={PREVIEW_VERSES.flatMap((v, i) => segmentsFor(v, i < PREVIEW_VERSES.length - 1))}
        style={[styles.readerPreviewText, { color: colors.text }, typography]}
      />
    );
  }
  return (
    <View style={styles.readerPreviewStack}>
      {PREVIEW_VERSES.map(v => (
        <WrapText
          key={v.verse}
          segments={segmentsFor(v, false)}
          style={[styles.readerPreviewText, { color: colors.text }, typography]}
        />
      ))}
    </View>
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

const NO_HIGHLIGHTS: Record<number, string> = {};
const NO_NOTE_MARKS = { spans: new Map<number, number>(), ends: new Map<number, number>() };

export default function BibleScreen({ initialJourneyReading }: { initialJourneyReading?: JourneyReadingSession } = {}) {
  const triggerNotificationPrime = useNotificationPrime();
  const [readerSettings, setReaderSettings, resetReaderSettings] = useBibleReaderSettings();
  // The reader follows the app-wide appearance (Account → Appearance). The old
  // reader-local Theme toggle was retired into it — see migrateReaderThemeToAppearance.
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  // Journey reading mode: a day handed us one of its passages. The reader
  // shows it as a focus range with a floating Done / exit bar; both return to
  // the day, Done also ticks the day's READ row. Ends on blur.
  const [journeyReading, setJourneyReadingSession] = useState<JourneyReadingSession | null>(null);
  // Ref twin for effects that run in the same commit as the focus effect (the
  // chapter-change effect below reads it before the state has re-rendered).
  const journeyReadingRef = useRef<JourneyReadingSession | null>(null);
  // Current chapter, readable from the focus callback without re-subscribing.
  const chapterRef = useRef({ bookId: '', chapter: 0 });
  const searchTargetRef = useRef<VerseTarget | null>(null);
  const returnToJourneyDay = useCallback((session: JourneyReadingSession, done: boolean) => {
    if (done && (journeyReadingRef.current !== session || !isJourneyReadingChapter(session, chapterRef.current))) return;
    if (done) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // The day records the tick itself on focus (its journey hook is the live
      // one); this screen only carries the result back.
      setJourneyReadingResult({ journeyId: session.journeyId, dayIndex: session.dayIndex, passageKey: passageReadKey(session.passage) });
    } else {
      Haptics.selectionAsync();
    }
    // The reader was pushed over the day (/journey/read), so this is a pop
    // back to the still-mounted day, which reads the result on focus. The
    // session is left live for the blur cleanup: it must still see a journey
    // reading so it does NOT re-show the tab bar over the day.
    router.back();
  }, [router]);
  // Android ignores presentationStyle="pageSheet" — modals render full-screen
  // edge-to-edge, so their content must clear the status bar/camera itself.
  const modalTopInset = Platform.OS === 'android' ? { paddingTop: insets.top } : null;
  const [translation, setTranslation] = useTranslation();
  const { profile } = useOnboardingProfile();
  // First name woven into AI explanations/chat so they speak to the reader.
  const readerName = profile?.name?.trim().split(' ')[0]?.slice(0, 50) || null;
  const [{ bookId, chapter }, setReaderLocation] = useBibleReaderLocation(initialJourneyReading?.passage);
  chapterRef.current = { bookId, chapter };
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
  // Paragraph layout only where the text carries real structure (api.bible
  // translations); bible-api.com texts always read verse-by-verse.
  const layoutAvailable = isStructuredTranslation(translation);
  const readerLayout: BibleReaderLayout = layoutAvailable ? readerSettings.layout : 'verses';

  const {
    highlights: libraryHighlights,
    notes: libraryNotes,
    saveHighlight,
    deleteHighlight,
    saveNote,
    deleteNote,
    saveReflection,
    insights: libraryInsights,
    saveInsight,
    deleteInsight,
    updateInsightChat,
    refresh: refreshLibrary,
  } = useLibrary();
  const libraryHighlightsRef = useRef(libraryHighlights);
  libraryHighlightsRef.current = libraryHighlights;

  // Seed the first render from the chapter cache (bundled Genesis 1 on first
  // launch, or the boot-warmed last-read chapter for a returning reader) so the
  // reader opens with real scripture and no loading spinner. Falls back to a
  // spinner only when the target chapter genuinely isn't cached yet.
  const [verses, setVerses] = useState<BibleVerse[]>(
    () => getCachedChapter(bookId, chapter, translation)?.verses ?? [],
  );
  // Paragraph/heading structure for the paragraph layout (NIV/NLT only; null
  // → derived from the verse text, see buildReaderBlocks).
  const [blocks, setBlocks] = useState<ChapterBlock[] | null>(
    () => getCachedChapter(bookId, chapter, translation)?.blocks ?? null,
  );
  // Publisher notice for licensed translations (NIV / NLT) — shown under the
  // chapter. Public-domain chapters carry none.
  const [chapterCopyright, setChapterCopyright] = useState<string | null>(
    () => getCachedChapter(bookId, chapter, translation)?.copyright ?? null,
  );
  const [loading, setLoading] = useState(() => !hasCachedChapter(bookId, chapter, translation));
  const [error, setError] = useState(false);
  // The server declined the read for the day (api.bible budget spent). Shown
  // instead of the connection error — Retry cannot clear it.
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [headerH, setHeaderH] = useState(0);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [highlights, setHighlights] = useState<Record<number, string>>({});
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const noteNotificationPrime = useNotificationPrimeOnDismiss(noteModalVisible);
  const [noteVerseNum, setNoteVerseNum] = useState<number>(0);
  // Inclusive end of the range the open note covers; equals noteVerseNum for a
  // single-verse note.
  const [noteVerseEnd, setNoteVerseEnd] = useState<number>(0);
  const [noteSelectedVerses, setNoteSelectedVerses] = useState<number[]>([]);
  const [noteDraftText, setNoteDraftText] = useState('');
  const [focusRange, setFocusRange] = useState<{ start: number; end: number } | null>(null);
  // Paragraph-layout blocks (see lib/readerParagraphs). Memoized so the
  // FlatList's data identity only changes when the chapter does.
  const readerBlocks = useMemo(() => buildReaderBlocks(verses, blocks), [verses, blocks]);
  const focusVerses = useMemo(
    () => (focusRange ? verses.filter(v => v.verse >= focusRange.start && v.verse <= focusRange.end) : []),
    [verses, focusRange],
  );
  const focusReaderBlocks = useMemo(
    () => sliceReaderBlocks(readerBlocks, focusRange),
    [readerBlocks, focusRange],
  );
  // A focused range the loaded translation has no verses for (the NIV omits
  // Matthew 17:21; a journey verified against another translation) would paint
  // an empty page with only "Read full chapter" — open the chapter instead.
  const focusEmpty =
    focusRange !== null && !loading && !error && !unavailable && verses.length > 0 &&
    (readerLayout === 'paragraph' ? focusReaderBlocks.length === 0 : focusVerses.length === 0);
  useEffect(() => {
    if (focusEmpty) setFocusRange(null);
  }, [focusEmpty]);
  // The plan's marks for the chapter on screen — only while a journey day's
  // passage is open, and only for that passage's own chapter.
  const journeyMarks = useMemo(() => {
    const map = new Map<number, JourneyMark[]>();
    const p = journeyReading?.passage;
    if (p && p.bookId === bookId && p.chapter === chapter) {
      for (const m of p.marks ?? []) map.set(m.verse, [...(map.get(m.verse) ?? []), m]);
    }
    return map;
  }, [journeyReading, bookId, chapter]);
  const [popupOpen, setPopupOpen] = useState(false);
  const selectedVersesRef = useRef<Set<number>>(new Set());
  const popupOpenRef = useRef(false);
  const tabBarWasShown = useRef(false);
  const customizeTabBarWasShown = useRef(false);
  const aiTabBarWasShown = useRef(false);
  const chatTabBarWasShown = useRef(false);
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

  const scrollRef = useRef<FlatList<BibleVerse | ReaderBlock>>(null);
  const focusedReadingRef = useRef<ScrollView>(null);
  const passagePosition = useJourneyPosition(journeyReading && focusRange
    ? `${journeyReading.journeyId}:passage:${journeyReading.dayIndex}:${bookId}:${chapter}:${focusRange.start}-${focusRange.end}:${translation}`
    : null, focusedReadingRef);
  const lastScrollY = useRef(0);
  const tabBarShown = useRef(true);
  const setTabBarVisible = useCallback((visible: boolean, animated: boolean) => {
    // A journey reading is a focused page: the bar stays below the screen no
    // matter which of the reader's paths asks to show it, until the page closes.
    // Android's bar belongs to the covered tab navigator, so a pushed reader
    // must leave that navigator's visibility alone.
    const shown = visible && !initialJourneyReading && !journeyReadingRef.current;
    tabBarShown.current = shown;
    if (Platform.OS === 'ios') NativeTabBar.setVisible(shown, animated);
    else if (!initialJourneyReading) setAndroidTabBarVisible(shown);
  }, [initialJourneyReading]);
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

  // Android hardware back while this tab is focused; see the assignment below.
  const hardwareBackRef = useRef<() => boolean>(() => false);
  // Takes a verse target for the chapter already on screen; see the assignment below.
  const sameChapterTargetRef = useRef<() => void>(() => {});
  // On first mount the focus effect runs before the chapter effect in the same
  // commit, and the chapter effect's reset would wipe a range the focus effect
  // just set (a verse tap that opens the reader for the first time, e.g. a
  // widget tap on a cold launch). Until the chapter effect has run once, it is
  // the one that takes a pending verse target.
  const chapterEffectRanRef = useRef(false);
  useEffect(() => subscribeVerseTarget(() => sameChapterTargetRef.current()), []);

  // Restore tab bar and header buttons whenever this screen comes into focus
  useFocusEffect(useCallback(() => {
    isFocusedRef.current = true;
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => hardwareBackRef.current());
    // A journey day may have handed us a passage — take it BEFORE the tab-bar
    // call so the bar stays hidden for the session.
    const session = initialJourneyReading ? consumeJourneyReading() : null;
    if (session) {
      journeyReadingRef.current = session;
      setJourneyReadingSession(session);
      // Focus can arrive after mount effects. Apply the session's own range
      // here as well so either effect order opens the focused passage.
      const { passage } = session;
      if (chapterRef.current.bookId === passage.bookId && chapterRef.current.chapter === passage.chapter) {
        setFocusRange(journeyReadingRange(passage));
      }
    }
    // The verse popup survives tab switches; if it is still open, the bar must
    // stay below the screen or it paints over the popup's action row.
    setTabBarVisible(!popupOpenRef.current, false);
    headerCollapsedRef.current = false;
    headerCollapsed.value = withTiming(0, { duration: 200 });

    const target = isFocusedRef.current && !initialJourneyReading && chapterEffectRanRef.current
      ? consumeVerseTarget()
      : null;
    if (target !== null) setFocusRange({ start: target.verse, end: target.verseEnd ?? target.verse });

    refreshLibrary();

    return () => {
      backSub.remove();
      // Mark unfocused FIRST so any in-flight momentum scroll events bail out of
      // the tab-bar logic below instead of re-hiding the bar on the next tab.
      isFocusedRef.current = false;
      // Leaving ends a journey reading; the day's row stays unticked unless
      // Done carried a result. A journey reading only ever pops back to the
      // day, which keeps the bar hidden — re-showing it here would flash the
      // bar over the day for a frame. Any other blur is a tab switch, and the
      // ref is cleared FIRST so the bar can come back for whatever tab is next.
      const wasJourneyReading = !!journeyReadingRef.current;
      journeyReadingRef.current = null;
      setJourneyReadingSession(null);
      if (!wasJourneyReading && !initialJourneyReading) setTabBarVisible(true, false);
    };
  }, [headerCollapsed, initialJourneyReading, refreshLibrary, setTabBarVisible]));

  const [bookPickerVisible, setBookPickerVisible] = useState(false);
  const [translationPickerVisible, setTranslationPickerVisible] = useState(false);
  const [showMoreTranslations, setShowMoreTranslations] = useState(false);
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  // The verse popup's More sheet. `verseMore` is the passage it was opened on,
  // captured then (so a chapter change underneath can't swap it) and kept after
  // closing (so the sheet doesn't blank while it fades out); the key remounts
  // the sheet on each opening, so it always starts on its menu.
  const [verseMore, setVerseMore] = useState<VerseMoreTarget | null>(null);
  const [verseMoreOpen, setVerseMoreOpen] = useState(false);
  const [verseMoreKey, setVerseMoreKey] = useState(0);
  const verseMoreOpenRef = useRef(false);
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
  // The verse popup's Chat: the same sheet in chat-only mode, about the
  // selected verses. Nothing is generated up front, so there is no loading state.
  const [chatRequest, setChatRequest] = useState<AiExplainRequest | null>(null);
  const [chatVisible, setChatVisible] = useState(false);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  // The finished explanation waits here while the progress ring sweeps closed;
  // the ring's onDone applies it (see SelahSpinner fill mode).
  const [aiDone, setAiDone] = useState(false);
  const pendingAiTextRef = useRef('');
  const [aiError, setAiError] = useState<string | null>(null);

  const [reflectVisible, setReflectVisible] = useState(false);
  // Android keyboard lifts for the note + reflect modals (see lib/keyboardPad —
  // inside an RN Modal only the keyboardDidShow fallback works). One lift per
  // modal (their content measurements must not bleed into each other); each
  // modal pins its own scroll to the end — the writing card / answer input is
  // the last content — gated on its modal actually being open, so the search
  // modal's keyboard (input at the top) never triggers a pin. The reflect
  // modal's content is centered (flexGrow), so it anchors on an inner wrapper.
  const {
    liftStyle: noteKeyboardLift,
    keyboardHeight: noteKeyboardHeight,
    onViewportLayout: onNoteViewportLayout,
    onContentSizeChange: onNoteContentSizeChange,
  } = useModalKeyboardLift();
  const {
    liftStyle: reflectKeyboardLift,
    keyboardHeight: reflectKeyboardHeight,
    onViewportLayout: onReflectViewportLayout,
    onAnchorLayout: onReflectAnchorLayout,
  } = useModalKeyboardLift();
  const noteScrollRef = useAnimatedRef<ReAnimated.ScrollView>();
  const reflectScrollRef = useAnimatedRef<ReAnimated.ScrollView>();
  const notePinEnabled = useSharedValue(false);
  const reflectPinEnabled = useSharedValue(false);
  useEffect(() => {
    notePinEnabled.value = noteModalVisible;
  }, [noteModalVisible, notePinEnabled]);
  useEffect(() => {
    reflectPinEnabled.value = reflectVisible;
  }, [reflectVisible, reflectPinEnabled]);
  usePinScrollToEnd(noteKeyboardHeight, noteScrollRef, notePinEnabled);
  usePinScrollToEnd(reflectKeyboardHeight, reflectScrollRef, reflectPinEnabled);
  // Questions arrive one at a time: the opening question is grounded in the
  // chapter, each next one is generated from what the reader just wrote. They
  // accumulate here alongside the parallel answers as the pause unfolds.
  const [reflectQuestions, setReflectQuestions] = useState<string[]>([]);
  const [reflectAnswers, setReflectAnswers] = useState<string[]>([]);
  const [reflectIndex, setReflectIndex] = useState(0);
  // The AI's closing word — a short summary of what surfaced. Null until the
  // reader finishes the last question; its presence switches the modal to the
  // closing screen.
  const [reflectTakeaway, setReflectTakeaway] = useState<string | null>(null);
  const [reflectLoading, setReflectLoading] = useState(false); // full-screen: fetching the first question
  // Same closing-ring handshake as the explain sheet: the opening question
  // waits here until the ring finishes its sweep.
  const [reflectDone, setReflectDone] = useState(false);
  const pendingReflectQuestionRef = useRef('');
  const [reflectAdvancing, setReflectAdvancing] = useState(false); // inline: fetching the next question / takeaway
  const [reflectError, setReflectError] = useState<string | null>(null); // initial-load failure (restarts the pause)
  const [reflectStepError, setReflectStepError] = useState<string | null>(null); // a single failed step; retryable in place
  // A reflection question names a verse ("verse 6") that the reader can tap to
  // read it in place; this holds the verse(s) shown in that pop-up (null = closed).
  const [reflectVersePopup, setReflectVersePopup] = useState<{ label: string; lines: { verse: number; text: string }[] } | null>(null);

  const bookMeta = BIBLE_BOOKS.find(b => b.id === bookId);
  const bookName = bookMeta?.name ?? bookId;
  // Prev/Next roll over into the neighbouring book; only Genesis 1 and
  // Revelation 22 have nowhere to go.
  const hasPrevChapter = adjacentChapter(bookId, chapter, -1) !== null;
  const hasNextChapter = adjacentChapter(bookId, chapter, 1) !== null;
  const visibleTranslations = getVisibleTranslations(BIBLE_TRANSLATIONS, showMoreTranslations);

  // Chapter-grid cell size: 5 columns, 20px gutters, 8px gaps → fills the sheet edge-to-edge.
  const { width: windowWidth } = useWindowDimensions();
  const chapterCellSize = useMemo(() => Math.floor((windowWidth - 72) / 5), [windowWidth]);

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

  // A chapter counts as read once it has stayed open for 30s with the tab
  // focused — flipping through chapters or bouncing off the tab never fires.
  // One event per (book, chapter) arrival; the timer resets on navigation.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (isFocusedRef.current) track('chapter_read', { translation });
    }, 30_000);
    return () => clearTimeout(timer);
  }, [bookId, chapter, translation]);

  const load = useCallback(async (bId: string, ch: number, tr: Translation) => {
    // Discard a stale response if the reader changed book, chapter, or
    // translation while this fetch was in flight (matches the requestId idiom
    // used by the AI/reflection paths). Guards verses, loading, AND error so a
    // late request can't paint an old chapter or flip the flags for one the
    // reader already left.
    const requestId = loadRequestId.current + 1;
    loadRequestId.current = requestId;
    // Paint a cached chapter SYNCHRONOUSLY (this runs before the first await, in
    // the same commit as the navigation that triggered it). fetchChapter resolves
    // a tick later even on a pure cache hit, which was long enough to show the new
    // header and highlight map over the previous chapter's verses for one frame.
    const cached = getCachedChapter(bId, ch, tr);
    if (cached) {
      setVerses(cached.verses);
      setBlocks(cached.blocks ?? null);
      setChapterCopyright(cached.copyright ?? null);
    } else {
      setLoading(true);
    }
    setError(false);
    setUnavailable(null);
    try {
      const data = await fetchChapter(bId, ch, tr);
      if (loadRequestId.current === requestId) {
        setVerses(data.verses);
        setBlocks(data.blocks ?? null);
        setChapterCopyright(data.copyright ?? null);
      }
    } catch (e) {
      if (loadRequestId.current === requestId) {
        if (e instanceof ChapterUnavailableError) setUnavailable(e.message);
        else setError(true);
      }
    } finally {
      if (loadRequestId.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Leaving the passage chapter ends Done eligibility, even if we return later.
    if (journeyReadingRef.current && !isJourneyReadingChapter(journeyReadingRef.current, { bookId, chapter })) {
      journeyReadingRef.current = null;
      setJourneyReadingSession(null);
    }
    // A hidden reader must never change the shared native tab bar.
    if (isFocusedRef.current && !tabBarShown.current) setTabBarVisible(true, false);
    tabBarWasShown.current = false;

    const target = searchTargetRef.current ?? (isFocusedRef.current && !initialJourneyReading ? consumeVerseTarget() : null);
    searchTargetRef.current = null;
    chapterEffectRanRef.current = true;
    selectedVersesRef.current = new Set();
    popupOpenRef.current = false;
    setSelectedVerses([]);
    // Preserve the session range when focus and chapter effects share a commit.
    // Journey passages do not use the global verse-target handoff.
    const journeyPassage = journeyReadingRef.current?.passage;
    const journeyRange = journeyPassage && journeyPassage.bookId === bookId && journeyPassage.chapter === chapter
      ? journeyReadingRange(journeyPassage)
      : null;
    setFocusRange(target ? { start: target.verse, end: target.verseEnd ?? target.verse } : journeyRange);
    setPopupOpen(false);
    popupAnim.value = 0;
    scrollRef.current?.scrollToOffset({ offset: 0, animated: false });

    // Restore persisted highlights for this chapter (read ref to avoid re-running on every highlight change)
    const chapterHighlights = libraryHighlightsRef.current.filter(
      h => h.bookId === bookId && h.chapter === chapter && h.translation === translation
    );
    const highlightMap: Record<number, string> = {};
    chapterHighlights.forEach(h => {
      for (let v = h.verse; v <= (h.verseEnd ?? h.verse); v++) highlightMap[v] = h.color;
    });
    setHighlights(highlightMap);

    load(bookId, chapter, translation).then(() => {
      // Warm both neighbours, crossing into the next/previous book at the edges.
      const prev = adjacentChapter(bookId, chapter, -1);
      const next = adjacentChapter(bookId, chapter, 1);
      if (prev) fetchChapter(prev.bookId, prev.chapter, translation, { prefetch: true }).catch(() => {});
      if (next) fetchChapter(next.bookId, next.chapter, translation, { prefetch: true }).catch(() => {});
    });
  }, [bookId, chapter, translation, initialJourneyReading, load, popupAnim, setTabBarVisible]);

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

  // Notes in the open chapter, indexed for the reader's marks (notes stay keyed
  // by their START verse, see openNoteForSelection):
  //   spans — every verse a note covers → its start verse (dotted underline)
  //   ends  — the LAST verse of each note → its start verse (paragraph-layout
  //           pencil after the span; the verses layout puts it on the start row)
  // Recomputes when a note is added or removed (here or from the Library).
  const noteMarks = useMemo(() => {
    const spans = new Map<number, number>();
    const ends = new Map<number, number>();
    libraryNotes.forEach(n => {
      if (n.bookId !== bookId || n.chapter !== chapter || n.translation !== translation) return;
      const end = Math.max(n.verse, n.verseEnd ?? n.verse);
      for (let v = n.verse; v <= end; v++) spans.set(v, n.verse);
      ends.set(end, n.verse);
    });
    return { spans, ends };
  }, [libraryNotes, bookId, chapter, translation]);

  // A journey reading is the plan's clean page: the reader's own highlights and
  // note marks stay in the Library and off the passage (the day's gilt marks
  // still show). The popup keeps working off the real map underneath.
  const shownHighlights = initialJourneyReading ? NO_HIGHLIGHTS : highlights;
  const shownNoteMarks = initialJourneyReading ? NO_NOTE_MARKS : noteMarks;

  // The saved note (if any) for the verse the note modal is open on — used to
  // update it, or to delete it when the user clears the text and confirms.
  const existingNoteForVerse = useMemo(
    () => libraryNotes.find(
      n => n.bookId === bookId && n.chapter === chapter && n.verse === noteVerseNum && n.translation === translation,
    ),
    [libraryNotes, bookId, chapter, noteVerseNum, translation],
  );

  const existingNoteVerseNumbers = existingNoteForVerse
    ? noteVerseNumbers(existingNoteForVerse)
    : [];

  // The exact selected Scripture shown in the modal preview and stored on the
  // saved note. Noncontiguous selections deliberately skip verses in the gaps.
  // Poetry passages carry the translation's own line breaks — flatten them so
  // the preview (and the saved snapshot) reads as running text.
  const noteVerseText = useMemo(
    () => buildNoteVerseText(verses, noteSelectedVerses),
    [verses, noteSelectedVerses],
  );
  const noteRefLabel = formatNoteVerseSelection(noteSelectedVerses);

  // The draft differs from what's saved — only then is the confirm (✓) actionable.
  // Just opening a note leaves it unchanged, so ✓ stays disabled and only ✕ acts.
  // A changed span (an existing note reopened over a wider selection) is a
  // save-worthy change too, as long as there's text to keep.
  const noteDirty =
    noteDraftText.trim() !== (existingNoteForVerse?.noteText ?? '') ||
    (!!existingNoteForVerse &&
      noteDraftText.trim().length > 0 &&
      existingNoteVerseNumbers.join(',') !== noteSelectedVerses.join(','));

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
    // Search belongs to this reader instance, including on the same chapter.
    if (result.bookId === bookId && result.chapter === chapter) {
      setFocusRange({ start: result.verse, end: result.verse });
    } else {
      searchTargetRef.current = { verse: result.verse };
    }
    setReaderLocation({ bookId: result.bookId, chapter: result.chapter });
    closeSearch();
  }

  // Compress a sorted selection into range notation: [1,2,3] → "1-3",
  // [1,2,3,5] → "1-3, 5" — reads as a reference, not a list.
  function formatVerseRuns(sorted: number[]): string {
    const runs: string[] = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (const n of sorted.slice(1)) {
      if (n === prev + 1) { prev = n; continue; }
      runs.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = prev = n;
    }
    runs.push(start === prev ? `${start}` : `${start}-${prev}`);
    return runs.join(', ');
  }

  function buildSelectedAiRequest(): AiExplainRequest | null {
    const selected = [...selectedVersesRef.current].sort((a, b) => a - b);
    if (selected.length === 0) return null;

    const reference = `${bookName} ${chapter}:${formatVerseRuns(selected)}`;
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
    const passages = selected
      .map((num): SearchResult | null => {
        const verse = verses.find(v => v.verse === num);
        return verse
          ? {
              bookId,
              bookName,
              chapter,
              verse: num,
              text: cleanVerseText(verse.text),
              relevanceNote: selected.length === 1
                ? 'The verse this explanation covers.'
                : 'Part of the passage this explanation covers.',
            }
          : null;
      })
      .filter((p): p is SearchResult => p !== null);

    return {
      kind: 'verse',
      reference,
      passageText: selectedVerseText,
      preview,
      source: { bookId, chapter, verseNumbers: selected },
      passages,
    };
  }

  function buildChapterAiRequest(): AiExplainRequest {
    return {
      kind: 'chapter',
      reference: `${bookName} ${chapter}`,
      passageText: buildChapterPassageText(),
      preview: `${verses.length} verses in ${translation.toUpperCase()}`,
      source: { bookId, chapter },
      // One passage standing in for the whole chapter — its "Read" button in
      // the Library reopens the chapter.
      passages: verses.length > 0
        ? [{
            bookId,
            bookName,
            chapter,
            verse: verses[0].verse,
            text: cleanVerseText(verses[0].text),
            relevanceNote: 'The opening of the chapter this explanation covers.',
          }]
        : [],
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

    if (restoreTabBar) setTabBarVisible(false, true);

    track('explain_opened', { kind: request.kind, translation });
    setAiVisible(true);
    setAiRequest(request);
    setAiText('');
    setAiError(null);
    setAiLoading(true);
    setAiDone(false);
    pendingAiTextRef.current = '';
    aiChatRef.current = [];

    try {
      const result = await explainBiblePassage({
        kind: request.kind,
        reference: request.reference,
        passageText: request.passageText,
        translation,
        source: request.source,
      });
      if (aiRequestId.current === requestId) {
        // Held back until the ring sweeps shut; its onDone reveals the text.
        pendingAiTextRef.current = result;
        setAiDone(true);
      }
    } catch (e: unknown) {
      if (aiRequestId.current === requestId) {
        // GuestLimitError carries an empty message → no inline text shows; the
        // global pop-up is the surface. (Backstop only — the guard above stops it
        // before the panel opens in the common case.)
        setAiError(e instanceof Error ? e.message : 'Explanation failed - please try again');
        setAiLoading(false);
      }
    }
  }

  // The explanation shown on screen (the warm reading) and whether it's already
  // in the Library — the same question+answer identity the Ask tab's
  // saved-insight toggle uses, so re-saving the same explanation dedupes.
  // The reference is the title; source 'explain' files it under the Library's
  // Explanations category.
  const aiReading = aiText ? aiText.trim() : '';
  const savedAiInsight = aiReading && aiRequest
    ? libraryInsights.find(i => i.question === aiRequest.reference && i.answer === aiReading)
    : undefined;

  // The sheet reports each completed Ask-anything exchange here: remembered so
  // a later save carries the conversation, and written straight onto the saved
  // item when one already exists.
  const aiChatRef = useRef<BibleChatMessage[]>([]);

  function handleAiChatUpdate(messages: BibleChatMessage[]) {
    aiChatRef.current = messages;
    if (savedAiInsight) updateInsightChat(savedAiInsight.id, messages);
  }

  function toggleAiInsightSaved() {
    if (!aiRequest || !aiReading) return;
    if (savedAiInsight) {
      Haptics.selectionAsync();
      deleteInsight(savedAiInsight.id);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    track('explain_saved', { kind: aiRequest.kind, translation });
    saveInsight({
      question: aiRequest.reference,
      answer: aiReading,
      passages: aiRequest.passages,
      translation,
      source: 'explain',
      chat: aiChatRef.current.length > 0 ? aiChatRef.current : undefined,
    });
  }

  function explainSelectedVerses() {
    const request = buildSelectedAiRequest();
    if (!request) return;
    const restoreTabBar = tabBarWasShown.current || tabBarShown.current;
    closePopup(false);
    startAiExplanation(request, restoreTabBar);
  }

  function chatAboutSelectedVerses() {
    const request = buildSelectedAiRequest();
    if (!request) return;
    const restoreTabBar = tabBarWasShown.current || tabBarShown.current;
    closePopup(false);
    // Same guard as Explain: never open this sheet and the account pop-up in
    // the same tick (the iOS freeze). Passage chat draws on the Ask allowance.
    if (guestFeatureExhausted('ask')) {
      if (restoreTabBar) setTabBarVisible(true, true);
      showAccountUpsell('ask');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    chatTabBarWasShown.current = restoreTabBar;
    if (restoreTabBar) setTabBarVisible(false, true);
    track('passage_chat_opened', { translation });
    setChatRequest(request);
    setChatVisible(true);
  }

  function closeChatModal() {
    setChatVisible(false);
    if (chatTabBarWasShown.current) setTabBarVisible(true, true);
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
    track('reflect_started', { translation });
    const requestId = reflectRequestId.current + 1;
    reflectRequestId.current = requestId;
    reflectTabBarWasShown.current = tabBarShown.current;

    setMoreMenuVisible(false);
    setReflectVisible(true);
    setReflectQuestions([]);
    setReflectAnswers([]);
    setReflectIndex(0);
    setReflectTakeaway(null);
    setReflectError(null);
    setReflectStepError(null);
    setReflectVersePopup(null);
    setReflectLoading(true);
    setReflectDone(false);
    pendingReflectQuestionRef.current = '';

    if (tabBarShown.current) setTabBarVisible(false, true);

    try {
      // The opening question, grounded in the chapter (no answers yet).
      const turn = await generateReflectionTurn({
        reference: `${bookName} ${chapter}`,
        passageText: buildChapterPassageText(),
        translation,
        source: { bookId, chapter },
        readerName,
        stage: 'open',
        exchanges: [],
      });
      if (reflectRequestId.current !== requestId) return;
      if (!turn.question) throw new Error('Reflection request failed: the response was not usable. Please try again.');
      // Held back until the ring sweeps shut; its onDone reveals the question.
      pendingReflectQuestionRef.current = turn.question;
      setReflectDone(true);
    } catch (e: unknown) {
      if (reflectRequestId.current === requestId) {
        setReflectError(e instanceof Error ? e.message : 'Reflection failed - please try again');
        setReflectLoading(false);
      }
    }
  }

  // The Q&A the reader has answered so far, in order — the context every next
  // question (and the closing takeaway) is generated from.
  function buildReflectExchanges(): ReflectionExchange[] {
    const exchanges: ReflectionExchange[] = [];
    for (let i = 0; i < reflectQuestions.length; i++) {
      const answer = (reflectAnswers[i] ?? '').trim();
      if (!answer) break;
      exchanges.push({ question: reflectQuestions[i], answer });
    }
    return exchanges;
  }

  // The verses a "verse 6" / "verses 6-9" reference points at, looked up from the
  // chapter the reader is already viewing — so the pop-up shows real Scripture,
  // never an AI paraphrase. Empty if the cited number isn't in this chapter.
  function reflectVerseLinesFor(refText: string): { verse: number; text: string }[] {
    const nums = (refText.match(/\d+/g) ?? []).map(Number);
    if (nums.length === 0) return [];
    const lo = Math.min(nums[0], nums[nums.length - 1]);
    const hi = Math.max(nums[0], nums[nums.length - 1]);
    return verses
      .filter(v => v.verse >= lo && v.verse <= hi)
      .map(v => ({ verse: v.verse, text: cleanVerseText(v.text) }));
  }

  function openVersePopup(refText: string) {
    const lines = reflectVerseLinesFor(refText);
    if (lines.length === 0) return; // referenced verse isn't in this chapter — no-op
    Keyboard.dismiss();
    const lo = lines[0].verse;
    const hi = lines[lines.length - 1].verse;
    setReflectVersePopup({
      label: hi > lo ? `${bookName} ${chapter}:${lo}-${hi}` : `${bookName} ${chapter}:${lo}`,
      lines,
    });
  }

  // Split a question into WrapText segments with its verse reference turned into
  // a tappable link. A reference whose verse isn't in this chapter is left as
  // plain (un-tappable) text.
  function reflectQuestionSegments(text: string): WrapSegment[] {
    const segs: WrapSegment[] = [];
    let lastIndex = 0;
    VERSE_REF_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = VERSE_REF_RE.exec(text)) !== null) {
      if (match.index > lastIndex) segs.push({ text: text.slice(lastIndex, match.index) });
      const refText = match[0];
      if (reflectVerseLinesFor(refText).length > 0) {
        segs.push({
          text: refText,
          style: [styles.reflectVerseLink, { color: colors.accent }],
          onPress: () => openVersePopup(refText),
        });
      } else {
        segs.push({ text: refText });
      }
      lastIndex = match.index + refText.length;
    }
    if (lastIndex < text.length) segs.push({ text: text.slice(lastIndex) });
    return segs;
  }

  // The primary button. Moving forward over an already-seen question is instant;
  // at the frontier we ask the AI for the next question, or — once the reader has
  // answered the target number — for the closing takeaway.
  async function advanceReflection() {
    if (reflectAdvancing) return;
    if (!currentReflectAnswer.trim()) return;

    // Stepping back-and-forward over questions already fetched: just move on.
    if (reflectIndex < reflectQuestions.length - 1) {
      setReflectIndex(reflectIndex + 1);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const requestId = reflectRequestId.current;
    const exchanges = buildReflectExchanges();
    const closing = reflectQuestions.length >= REFLECTION_QUESTION_TARGET;
    setReflectStepError(null);
    setReflectAdvancing(true);
    try {
      const turn = await generateReflectionTurn({
        reference: `${bookName} ${chapter}`,
        passageText: buildChapterPassageText(),
        translation,
        source: { bookId, chapter },
        readerName,
        stage: closing ? 'close' : 'continue',
        exchanges,
      });
      if (reflectRequestId.current !== requestId) return;
      if (closing) {
        if (!turn.takeaway) throw new Error('Reflection request failed: the response was not usable. Please try again.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setReflectTakeaway(turn.takeaway);
      } else {
        if (!turn.question) throw new Error('Reflection request failed: the response was not usable. Please try again.');
        setReflectQuestions(prev => [...prev, turn.question as string]);
        setReflectAnswers(prev => [...prev, '']);
        setReflectIndex(reflectQuestions.length);
      }
    } catch (e: unknown) {
      if (reflectRequestId.current === requestId) {
        setReflectStepError(e instanceof Error ? e.message : 'Reflection failed - please try again');
      }
    } finally {
      if (reflectRequestId.current === requestId) setReflectAdvancing(false);
    }
  }

  function reflectGoBack() {
    setReflectStepError(null);
    // From the takeaway screen, back returns to the last question.
    if (reflectTakeaway) {
      setReflectTakeaway(null);
      return;
    }
    setReflectIndex(i => Math.max(0, i - 1));
  }

  function closeReflectModal() {
    reflectRequestId.current += 1;
    setReflectVisible(false);
    setReflectLoading(false);
    setReflectDone(false);
    pendingReflectQuestionRef.current = '';
    setReflectAdvancing(false);
    setReflectError(null);
    setReflectStepError(null);
    setReflectVersePopup(null);
    if (reflectTabBarWasShown.current) setTabBarVisible(true, true);
  }

  function updateReflectAnswer(text: string) {
    setReflectAnswers(prev => {
      const next = [...prev];
      next[reflectIndex] = text;
      return next;
    });
  }

  function saveCurrentReflection() {
    const trimmedAnswers = reflectAnswers.map(answer => answer.trim());
    if (!trimmedAnswers.some(Boolean) || reflectQuestions.length === 0) return;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    saveReflection({
      bookId,
      bookName,
      chapter,
      chapterText: buildChapterPassageText(),
      questions: reflectQuestions,
      answers: trimmedAnswers,
      translation,
    });
    closeReflectModal();
  }

  function closeAiModal() {
    aiRequestId.current += 1;
    setAiVisible(false);
    setAiLoading(false);
    setAiDone(false);
    pendingAiTextRef.current = '';
    setAiError(null);
    if (aiTabBarWasShown.current) setTabBarVisible(true, true);
  }

  // Pull up the note for the exact selected verses, pre-filled with whatever
  // was last saved for the note starting on the first verse. Notes stay keyed
  // by that first verse while preserving gaps in the selection separately.
  function openNoteForSelection(selection: number[]) {
    const normalized = noteVerseNumbers({
      verse: selection[0] ?? 0,
      verseEnd: selection[selection.length - 1],
      verseNumbers: selection,
    });
    const start = normalized[0];
    if (!start) return;
    const end = normalized[normalized.length - 1];
    const existing = libraryNotes.find(
      n => n.bookId === bookId && n.chapter === chapter && n.verse === start && n.translation === translation,
    );
    setNoteVerseNum(start);
    setNoteVerseEnd(end);
    setNoteSelectedVerses(normalized);
    setNoteDraftText(existing?.noteText ?? '');
    closePopup(false);
    setNoteModalVisible(true);
  }

  // The inline note glyph: reopen the saved note with its exact selection.
  function openNoteForVerse(verseNum: number) {
    if (!verseNum) return;
    const existing = libraryNotes.find(
      n => n.bookId === bookId && n.chapter === chapter && n.verse === verseNum && n.translation === translation,
    );
    openNoteForSelection(existing ? noteVerseNumbers(existing) : [verseNum]);
  }

  function closeNoteModal() {
    setNoteModalVisible(false);
    if (tabBarWasShown.current) setTabBarVisible(true, true);
  }

  function goChapter(delta: 1 | -1) {
    const target = adjacentChapter(bookId, chapter, delta);
    if (!target) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setReaderLocation(target);
  }

  function pickChapter(book: BibleBook, ch: number) {
    Haptics.selectionAsync();
    setReaderLocation({ bookId: book.id, chapter: ch });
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
    if (tabBarShown.current) setTabBarVisible(false, true);
    setCustomizeVisible(true);
  }

  function closeCustomizeSheet() {
    setCustomizeVisible(false);
    if (customizeTabBarWasShown.current) setTabBarVisible(true, true);
  }

  function showPopup() {
    popupOpenRef.current = true;
    setPopupOpen(true);
    tabBarWasShown.current = tabBarShown.current;
    if (tabBarShown.current) setTabBarVisible(false, true);
    popupAnim.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
  }

  function closePopup(restoreTabBar = true) {
    if (!popupOpenRef.current) return;
    popupOpenRef.current = false;
    setPopupOpen(false);
    selectedVersesRef.current = new Set();
    setSelectedVerses([]);
    if (restoreTabBar && tabBarWasShown.current) setTabBarVisible(true, true);
    popupAnim.value = withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) });
  }

  // A widget tap can land while this tab is already open on the very chapter it
  // names: no focus or chapter change follows to pick the target up, and it
  // would linger until it focused some later chapter. Take it on the spot, as
  // search does on the same chapter; any other chapter is left to the chapter
  // effect, which the tap's own chapter change triggers.
  sameChapterTargetRef.current = () => {
    const target = peekVerseTarget();
    if (!target || initialJourneyReading || !isFocusedRef.current) return;
    if (target.bookId !== bookId || target.chapter !== chapter) return;
    consumeVerseTarget();
    closePopup();
    setFocusRange({ start: target.verse, end: target.verseEnd ?? target.verse });
    focusedReadingRef.current?.scrollTo({ y: 0, animated: false });
  };

  // Android hardware back: close the verse popup (an overlay, not a Modal), then
  // leave a focused passage for the full chapter, before the OS default — which
  // on the tab root is exiting the app. A journey reading pops to its day as usual.
  hardwareBackRef.current = () => {
    if (popupOpenRef.current) {
      closePopup();
      return true;
    }
    if (focusRange !== null && !initialJourneyReading) {
      setFocusRange(null);
      return true;
    }
    return false;
  };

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

  // Stable callbacks for the memoized VerseRows. The reference never changes, so
  // React.memo holds and tapping ONE verse no longer re-renders every other verse
  // in the chapter (the cost that adds up in long chapters like Psalm 119). Each
  // call routes through a ref to the LATEST handler, so there's no stale
  // bookId/chapter/translation/notes closure — correctness is identical to calling
  // the function directly.
  const versePressRef = useRef(handleVersePress);
  versePressRef.current = handleVersePress;
  const openNoteRef = useRef(openNoteForVerse);
  openNoteRef.current = openNoteForVerse;
  const onVersePress = useCallback((verseNum: number) => versePressRef.current(verseNum), []);

  // One block of the paragraph layout (used by both the chapter list and the
  // focused-passage view).
  const renderReaderBlock = (block: ReaderBlock) => {
    if (block.kind === 'heading') {
      return <HeadingRow level={block.level} text={block.text} attached={block.attached} colors={colors} typography={readerTypography} />;
    }
    if (block.kind === 'blank') {
      return <View style={{ height: Math.round(readerTypography.lineHeight * 0.5) }} />;
    }
    return (
      <ParagraphRow
        kind={block.kind}
        runs={block.runs}
        indent={block.indent}
        italic={block.italic}
        gapAfter={block.gapAfter}
        selectedVerses={selectedVerses}
        highlights={shownHighlights}
        noteSpans={shownNoteMarks.spans}
        noteEnds={shownNoteMarks.ends}
        colors={colors}
        typography={readerTypography}
        onPress={onVersePress}
        onOpenNote={onVerseOpenNote}
        marks={journeyMarks}
      />
    );
  };
  const onVerseOpenNote = useCallback((verseNum: number) => openNoteRef.current(verseNum), []);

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

  // ── Verse popup → More ──
  const translationLabel = BIBLE_TRANSLATIONS.find(t => t.value === translation)?.label ?? translation.toUpperCase();

  function openVerseMore() {
    const sel = [...selectedVersesRef.current].sort((a, b) => a - b);
    if (sel.length === 0) return;
    const textOf = (n: number) => verses.find(v => v.verse === n)?.text.trim() ?? '';
    const join = (parts: string[]) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    const start = sel[0];
    const end = sel[sel.length - 1];
    const name = bookMeta?.name ?? bookId;
    setVerseMore({
      bookId,
      bookName: name,
      chapter,
      translation,
      translationLabel,
      verseCount: sel.length,
      reference: `${name} ${chapter}:${formatNoteVerseSelection(sel)}`,
      text: join(sel.map(textOf)),
      start,
      end,
      // A widget shows one passage: a gappy selection (3 and 7) becomes 3-7.
      widgetText: join(verses.filter(v => v.verse >= start && v.verse <= end).map(v => v.text.trim())),
    });
    setVerseMoreKey(k => k + 1);
    verseMoreOpenRef.current = true;
    setVerseMoreOpen(true);
    closePopup(false);
  }

  function closeVerseMore() {
    if (!verseMoreOpenRef.current) return;
    verseMoreOpenRef.current = false;
    setVerseMoreOpen(false);
    if (tabBarWasShown.current) setTabBarVisible(true, true);
  }

  async function setVerseOnWidget(place: WidgetPlace) {
    const target = verseMore;
    if (!target) return;
    await writeWidgetChosenVerse(place, {
      bookId: target.bookId,
      bookName: target.bookName,
      chapter: target.chapter,
      verse: target.start,
      ...(target.end > target.start ? { verseEnd: target.end } : {}),
      text: target.widgetText,
      translation: target.translation,
    });
    track('widget_verse_set', { place, verse_count: target.end - target.start + 1 });
    syncWidgets();
  }

  async function copyVerseMore() {
    const target = verseMore;
    if (!target) return;
    await Clipboard.setStringAsync(`${quoteVerse(target.text)}\n${target.reference} ${target.translationLabel}`);
    track('verse_copied', { verse_count: target.verseCount });
  }

  // Collapse/expand the header and hide/show the platform tab bar on scroll
  // direction. A JS onScroll handler (not a worklet) because FlatList needs the
  // JS scroll event to drive its own virtualization; this rides along on it. The
  // mounted tree is now small (virtualized), so the per-frame cost is cheap.
  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastScrollY.current;
    lastScrollY.current = y;

    if (dy > 10) {
      if (!headerCollapsedRef.current) {
        headerCollapsedRef.current = true;
        headerCollapsed.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) });
      }
      // Only the focused tab may drive the shared bar. A blurred Bible
      // screen still emits momentum scroll events after a fast flick + tab
      // switch; without this guard a late event hides the bar on the new tab.
      if (isFocusedRef.current && tabBarShown.current) setTabBarVisible(false, true);
    } else if (dy < -8) {
      if (headerCollapsedRef.current && !popupOpenRef.current) {
        headerCollapsedRef.current = false;
        headerCollapsed.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
      }
      if (isFocusedRef.current && !tabBarShown.current && !popupOpenRef.current) {
        setTabBarVisible(true, true);
      }
    }
  }

  function onHeaderLayout(e: LayoutChangeEvent) {
    setHeaderH(e.nativeEvent.layout.height);
  }

  const currentReflectQuestion = reflectQuestions[reflectIndex] ?? '';
  const currentReflectAnswer = reflectAnswers[reflectIndex] ?? '';
  const canSaveReflection = reflectAnswers.some(answer => answer.trim().length > 0);
  // On the last question, the primary button asks the AI for its takeaway
  // rather than advancing to another question.
  const reflectAtFinalQuestion = reflectIndex === reflectQuestions.length - 1
    && reflectQuestions.length >= REFLECTION_QUESTION_TARGET;
  const reflectShowingTakeaway = reflectTakeaway !== null;
  // Progress across the fixed arc: each question plus the closing takeaway.
  const reflectProgress = reflectShowingTakeaway
    ? 1
    : (reflectIndex + 1) / (REFLECTION_QUESTION_TARGET + 1);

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
          <SelahSpinner size={34} color={colors.accent} />
        </View>
      ) : unavailable ? (
        <View style={[styles.centered, { paddingTop: headerH }]}>
          <View style={[styles.errorCard, { backgroundColor: colors.surface }]}>
            <Ionicons name="time-outline" size={32} color={colors.textSecondary} />
            <Text style={[styles.errorText, { color: colors.text }]}>{unavailable}</Text>
          </View>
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
        // Scrollable so a long focused passage (e.g. a journey day like John
        // 20:1-18 or Psalm 46:1-11) can be read in full. contentContainerStyle
        // keeps a short excerpt vertically centered (flexGrow:1 + center) while
        // letting a tall one expand and scroll instead of overflowing off-screen.
        <ScrollView
          ref={focusedReadingRef}
          onScroll={passagePosition.onScroll}
          onContentSizeChange={passagePosition.onContentSizeChange}
          scrollEventThrottle={100}
          style={styles.passageFocusScroll}
          contentContainerStyle={[styles.passageFocus, { paddingTop: headerH, paddingBottom: insets.bottom + (initialJourneyReading ? 132 : 60) }]}
          showsVerticalScrollIndicator={false}
        >
          {readerLayout === 'paragraph'
            ? focusReaderBlocks.map(block => <React.Fragment key={block.key}>{renderReaderBlock(block)}</React.Fragment>)
            : focusVerses.map((v) => (
                <VerseRow
                  key={v.verse}
                  verse={v}
                  cleanText={cleanVerseText(v.text)}
                  isSelected={selectedVerses.includes(v.verse)}
                  highlightColor={shownHighlights[v.verse] ?? null}
                  hasNote={shownNoteMarks.spans.get(v.verse) === v.verse}
                  noted={shownNoteMarks.spans.has(v.verse)}
                  colors={colors}
                  typography={readerTypography}
                  onPress={onVersePress}
                  onOpenNote={onVerseOpenNote}
                  marks={journeyMarks.get(v.verse) ?? null}
                />
              ))}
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
        </ScrollView>
      ) : (
        <FlatList<BibleVerse | ReaderBlock>
          ref={scrollRef}
          // One item per verse in the 'verses' layout, one per block (heading /
          // paragraph / poetry line) in the 'paragraph' layout — both stay windowed.
          data={readerLayout === 'paragraph' ? readerBlocks : verses}
          keyExtractor={(item) => ('kind' in item ? `b${item.key}` : `v${item.verse}`)}
          renderItem={({ item }) =>
            'kind' in item ? (
              renderReaderBlock(item)
            ) : (
              <VerseRow
                verse={item}
                cleanText={cleanVerseText(item.text)}
                isSelected={selectedVerses.includes(item.verse)}
                highlightColor={shownHighlights[item.verse] ?? null}
                hasNote={shownNoteMarks.spans.get(item.verse) === item.verse}
                noted={shownNoteMarks.spans.has(item.verse)}
                colors={colors}
                typography={readerTypography}
                onPress={onVersePress}
                onOpenNote={onVerseOpenNote}
                marks={journeyMarks.get(item.verse) ?? null}
              />
            )
          }
          // FlatList only re-renders cells when `data` or `extraData` changes, so
          // feed it every value the rows depend on (selection, highlights, notes,
          // theme, type settings). The memoized VerseRow then skips any verse
          // whose props didn't actually change.
          extraData={[selectedVerses, shownHighlights, shownNoteMarks, readerTypography, colors, journeyMarks]}
          contentContainerStyle={[styles.passage, { paddingTop: headerH + 4, paddingBottom: insets.bottom + (initialJourneyReading ? 172 : 100) }]}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          // Virtualize: a long chapter (Psalm 119 = 176 verses → thousands of
          // per-word <Text>s) now mounts only the verses near the viewport instead
          // of all at once. Mounting the whole un-virtualized tree was the scroll-
          // jank root cause (cost scaled with chapter length).
          //
          // removeClippedSubviews stays FALSE on purpose: that cell-clipping path
          // is what used to drop wrapped lines on iOS. Plain windowing (mounting /
          // unmounting whole verse rows) is safe now because every word is its own
          // single-line <Text> — there is no multiline <Text> left to mis-wrap
          // when a row remounts. (Verify on device: Phil 4:17 / 2:18 not cut off.)
          removeClippedSubviews={false}
          windowSize={5}
          initialNumToRender={12}
          maxToRenderPerBatch={8}
          ListFooterComponent={
            <>
              {chapterCopyright != null && (
                <WrapText
                  text={chapterCopyright}
                  style={[styles.copyrightLine, { color: colors.textSecondary }]}
                />
              )}
              <View style={[styles.navBar, { borderTopColor: colors.tabBarBorder }]}>
              <Pressable
                onPress={() => goChapter(-1)}
                disabled={!hasPrevChapter}
                style={({ pressed }) => [styles.navBtn, { opacity: !hasPrevChapter ? 0.28 : pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="chevron-back" size={19} color={colors.accent} />
                <Text style={[styles.navBtnLabel, { color: colors.accent }]}>Prev</Text>
              </Pressable>

              {REFLECT_ENABLED && (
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
              )}

              <Pressable
                onPress={() => goChapter(1)}
                disabled={!hasNextChapter}
                style={({ pressed }) => [styles.navBtn, { opacity: !hasNextChapter ? 0.28 : pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.navBtnLabel, { color: colors.accent }]}>Next</Text>
                <Ionicons name="chevron-forward" size={19} color={colors.accent} />
              </Pressable>
              </View>
            </>
          }
        />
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
                  // Re-coloring part of an existing highlight keeps its other
                  // verses on screen in their old color (only `sel` is repainted
                  // above) — but saveHighlight's overlap replacement removes the
                  // WHOLE old row. Split the un-selected remainder into its own
                  // runs and re-save them in their original color, so the
                  // persisted rows match what the reader sees instead of the
                  // remainder silently vanishing on the next chapter rebuild.
                  const remainders: { run: number[]; color: string }[] = [];
                  chapHls.forEach(h => {
                    const hEnd = h.verseEnd ?? h.verse;
                    let touchesSelection = false;
                    for (let v = h.verse; v <= hEnd; v++) if (selSet.has(v)) { touchesSelection = true; break; }
                    if (!touchesSelection) return;
                    let current: number[] | null = null;
                    for (let v = h.verse; v <= hEnd; v++) {
                      if (selSet.has(v)) { current = null; continue; }
                      if (current) current.push(v);
                      else { current = [v]; remainders.push({ run: current, color: h.color }); }
                    }
                  });
                  const saveRun = (run: number[], runColor: string) => {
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
                      color: runColor,
                      translation,
                    });
                  };
                  // New color first — its overlap replacement clears the old
                  // rows — then the remainders, which land on now-free verses.
                  runs.forEach(run => saveRun(run, color));
                  remainders.forEach(({ run, color: keptColor }) => saveRun(run, keptColor));
                  track('highlight_created', { verse_count: sel.length });
                  triggerNotificationPrime('highlight_saved');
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
            onPress={chatAboutSelectedVerses}
            style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={21} color={colors.accent} />
            <Text style={[styles.popupActionLabel, { color: colors.text }]}>Chat</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              const sel = [...selectedVersesRef.current].sort((a, b) => a - b);
              openNoteForSelection(sel);
            }}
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
          <Pressable
            onPress={openVerseMore}
            style={({ pressed }) => [styles.popupAction, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="ellipsis-horizontal-circle-outline" size={21} color={colors.accent} />
            <Text style={[styles.popupActionLabel, { color: colors.text }]}>More</Text>
          </Pressable>
        </View>
      </ReAnimated.View>

      {/* ── Search modal ── */}
      {/* Journey reading: a floating exit + Done, the tab bar kept below the
          screen. Done ticks the day's READ row and returns to the day; exit
          returns without ticking. */}
      {initialJourneyReading ? (
        <View pointerEvents="box-none" style={[styles.journeyBar, { bottom: insets.bottom + 4 }]}>
          <JourneyReadingButton onPress={() => returnToJourneyDay(initialJourneyReading, false)} />
          {journeyReading && isJourneyReadingChapter(journeyReading, { bookId, chapter }) ? (
            <JourneyReadingButton label="Done reading" onPress={() => returnToJourneyDay(journeyReading, true)} />
          ) : null}
        </View>
      ) : null}

      <Modal
        visible={searchVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeSearch}
      >
        <View style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}>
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
              selectionColor={colors.accent}
              value={searchQuery}
              onChangeText={setSearchQuery}
              maxLength={500}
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
              <SelahSpinner size={34} color={colors.accent} />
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
                  <WrapText text={item.text} style={[styles.searchResultText, { color: colors.text }]} maxLines={4} />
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
        {/* Guest-limit upsell host for the search sheet — search is a guest-
            limited AI feature, and the root-level instance can't present over
            this Modal on iOS (same reason as the Explanation/Reflect sheets). */}
        <AccountUpsellModal />
      </Modal>

      {/* ── Verse popup → More ── */}
      <VerseMoreSheet
        key={verseMoreKey}
        visible={verseMoreOpen}
        colors={colors}
        bottomInset={insets.bottom}
        reference={verseMore ? `${verseMore.reference} · ${verseMore.translationLabel}` : ''}
        text={verseMore?.text ?? ''}
        onSetWidget={setVerseOnWidget}
        onCopy={copyVerseMore}
        onClose={closeVerseMore}
      />

      {/* ── AI explanation modal ── */}
      <ExplanationSheet
        visible={aiVisible}
        onClose={closeAiModal}
        colors={colors}
        kind={aiRequest?.kind ?? 'verse'}
        reference={aiRequest?.reference ?? ''}
        preview={aiRequest?.preview ?? ''}
        reading={aiReading}
        loading={aiLoading}
        spinnerDone={aiDone}
        onSpinnerDone={() => {
          setAiText(pendingAiTextRef.current);
          pendingAiTextRef.current = '';
          setAiLoading(false);
          setAiDone(false);
        }}
        error={aiError}
        onRetry={() => aiRequest && startAiExplanation(aiRequest, aiTabBarWasShown.current)}
        saved={!!savedAiInsight}
        onToggleSave={toggleAiInsightSaved}
        passageText={aiRequest?.passageText ?? ''}
        translation={translation}
        source={aiRequest?.source}
        readerName={readerName}
        onChatUpdate={handleAiChatUpdate}
      />

      {/* ── Passage chat modal ── */}
      <ExplanationSheet
        mode="chat"
        visible={chatVisible}
        onClose={closeChatModal}
        colors={colors}
        kind="verse"
        reference={chatRequest?.reference ?? ''}
        preview={chatRequest?.preview ?? ''}
        reading=""
        saved={false}
        onToggleSave={() => {}}
        passageText={chatRequest?.passageText ?? ''}
        translation={translation}
        source={chatRequest?.source}
        readerName={readerName}
      />

      {/* ── Book picker modal ── */}
      <Modal
        visible={bookPickerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          // Android Back from the chapter grid or Recent steps back to the
          // book list, like the header chevron. (iOS calls this on swipe-down,
          // which must close the sheet.)
          if (Platform.OS === 'android' && (pickerBook || pickerHistory)) {
            setPickerBook(null);
            setPickerHistory(false);
            return;
          }
          closeBookPicker();
        }}
      >
        <View style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}>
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
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setMoreMenuVisible(false)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMoreMenuVisible(false)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.moreMenuContainer,
              { top: headerH - 4, right: 14 },
              // BlurView can't blur through a Modal window on Android, so the
              // menu needs an opaque backing (also lets elevation cast).
              Platform.OS === 'android' && { backgroundColor: colors.surface },
            ]}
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
              {REFLECT_ENABLED && (
                <>
                  <View style={[styles.moreMenuDivider, { backgroundColor: colors.tabBarBorder }]} />
                  <Pressable
                    onPress={startReflection}
                    style={({ pressed }) => [styles.moreMenuItem, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Ionicons name="heart-outline" size={17} color={colors.accent} />
                    <Text style={[styles.moreMenuItemText, { color: colors.text }]}>Reflect</Text>
                  </Pressable>
                </>
              )}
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
        {/* Guest-limit upsell host for the more menu — Explain chapter/Reflect
            guard before dismissing it, and the root-level instance can't
            present over this Modal on iOS (same reason as the search sheet). */}
        <AccountUpsellModal />
      </Modal>

      {/* ── Reader customization sheet ── */}
      <ReaderCustomizeSheet
        visible={customizeVisible}
        settings={readerSettings}
        layoutAvailable={layoutAvailable}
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
        onDismiss={noteNotificationPrime.onDismiss}
      >
        <View style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}>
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
              {bookName} {chapter}:{noteRefLabel}
            </Text>
            <Pressable
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                if (noteDraftText.trim()) {
                  saveNote({
                    bookId,
                    bookName,
                    chapter,
                    verse: noteVerseNum,
                    verseEnd: noteVerseEnd > noteVerseNum ? noteVerseEnd : undefined,
                    verseNumbers: noteSelectedVerses,
                    verseText: noteVerseText,
                    noteText: noteDraftText.trim(),
                    translation,
                  });
                  // Creation only — edits to an existing note aren't the signal.
                  if (!existingNoteForVerse) {
                    track('note_created', { verse_count: noteSelectedVerses.length });
                    noteNotificationPrime.request('note_saved');
                  }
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
              {noteSelectedVerses.length > 1 ? 'Verses' : 'Verse'}
            </Text>
            <WrapText
              text={noteVerseText}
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
                value={noteDraftText}
                onChangeText={setNoteDraftText}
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

      {/* ── Reflection modal ── */}
      <Modal
        visible={reflectVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeReflectModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalContainer, modalTopInset, { backgroundColor: colors.background }]}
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
            <Pressable
              onPress={saveCurrentReflection}
              disabled={!canSaveReflection || reflectLoading || reflectAdvancing || !!reflectError}
              hitSlop={10}
              style={({ pressed }) => [
                styles.pickerIconBtn,
                {
                  backgroundColor: colors.accentSubtle,
                  opacity: !canSaveReflection || reflectLoading || reflectAdvancing || !!reflectError ? 0.4 : pressed ? 0.6 : 1,
                },
              ]}
            >
              <Ionicons name="checkmark" size={24} color={colors.accent} />
            </Pressable>
          </View>

          {!reflectLoading && !reflectError && reflectQuestions.length > 0 && (
            <View style={[styles.reflectProgressTrack, { backgroundColor: colors.accentSubtle }]}>
              <View
                style={[
                  styles.reflectProgressFill,
                  { backgroundColor: colors.accent, width: `${reflectProgress * 100}%` },
                ]}
              />
            </View>
          )}

          {reflectLoading ? (
            <View style={styles.aiState}>
              <SelahSpinner
                size={34}
                color={colors.accent}
                fill
                done={reflectDone}
                onDone={() => {
                  const question = pendingReflectQuestionRef.current;
                  pendingReflectQuestionRef.current = '';
                  if (question) {
                    setReflectQuestions([question]);
                    setReflectAnswers(['']);
                  }
                  setReflectLoading(false);
                  setReflectDone(false);
                }}
              />
              <Text style={[styles.aiStateText, { color: colors.textSecondary }]}>Preparing reflection...</Text>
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
          ) : reflectShowingTakeaway ? (
            <ScrollView
              contentContainerStyle={[styles.reflectBody, { paddingBottom: insets.bottom + 28 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.reflectReference, { color: colors.accent }]}>REFLECTION</Text>
              <WrapText text={reflectTakeaway ?? ''} style={[styles.reflectTakeawayText, { color: colors.text }]} />

              <View style={styles.reflectFooter}>
                <Pressable
                  onPress={reflectGoBack}
                  style={({ pressed }) => [
                    styles.reflectSecondaryButton,
                    { borderColor: colors.accent + '55', opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <Ionicons name="chevron-back" size={16} color={colors.accent} />
                  <Text style={[styles.reflectSecondaryText, { color: colors.accent }]}>Back</Text>
                </Pressable>

                <Pressable
                  onPress={saveCurrentReflection}
                  style={({ pressed }) => [
                    styles.reflectPrimaryButton,
                    { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Text style={[styles.reflectPrimaryText, { color: '#FFFFFF' }]}>Save reflection</Text>
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            </ScrollView>
          ) : (
            <View style={[styles.noteModalBody, styles.keyboardClip]}>
            <ReAnimated.View style={[styles.noteModalBody, reflectKeyboardLift]}>
            <ReAnimated.ScrollView
              ref={reflectScrollRef}
              contentContainerStyle={[styles.reflectBody, { paddingBottom: insets.bottom + 28 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              onLayout={onReflectViewportLayout}
            >
              {/* reflectBody flexGrows and centers, so the lift anchors on this
                  wrapper — the real extent of the content. */}
              <View onLayout={onReflectAnchorLayout}>
              <Text style={[styles.reflectReference, { color: colors.accent }]}>
                {bookName} {chapter} · {translation.toUpperCase()}
              </Text>
              <WrapText
                segments={reflectQuestionSegments(currentReflectQuestion)}
                style={[styles.reflectQuestion, { color: colors.text }]}
              />

              <TextInput
                style={[
                  styles.reflectInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.tabBarBorder,
                  },
                ]}
                placeholder="Write what comes to mind..."
                placeholderTextColor={colors.textSecondary}
                selectionColor={colors.accent}
                value={currentReflectAnswer}
                onChangeText={updateReflectAnswer}
                maxLength={1200}
                multiline
                autoFocus
                textAlignVertical="top"
              />

              {reflectStepError && (
                <Text style={[styles.reflectStepError, { color: colors.accent }]}>{reflectStepError}</Text>
              )}

              <View style={styles.reflectFooter}>
                <Pressable
                  onPress={reflectGoBack}
                  disabled={reflectIndex === 0}
                  style={({ pressed }) => [
                    styles.reflectSecondaryButton,
                    {
                      borderColor: colors.accent + '55',
                      opacity: reflectIndex === 0 ? 0.35 : pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <Ionicons name="chevron-back" size={16} color={colors.accent} />
                  <Text style={[styles.reflectSecondaryText, { color: colors.accent }]}>Back</Text>
                </Pressable>

                <Pressable
                  onPress={advanceReflection}
                  disabled={!currentReflectAnswer.trim() || reflectAdvancing}
                  style={({ pressed }) => [
                    styles.reflectPrimaryButton,
                    {
                      backgroundColor: colors.accentSubtle,
                      opacity: !currentReflectAnswer.trim() || reflectAdvancing ? 0.4 : pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  {reflectAdvancing ? (
                    <SelahSpinner size={20} color={colors.accent} />
                  ) : (
                    <>
                      <Text style={[styles.reflectPrimaryText, { color: colors.accent }]}>
                        {reflectAtFinalQuestion ? 'Reveal takeaway' : 'Next question'}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.accent}
                      />
                    </>
                  )}
                </Pressable>
              </View>
              </View>
            </ReAnimated.ScrollView>
            </ReAnimated.View>
            </View>
          )}

          {/* Tapping a "verse 6" link in a question reveals the verse here. An
              absolute overlay inside this modal (NOT a nested Modal — stacking
              two iOS modals mid-transition freezes the app). */}
          {reflectVersePopup && (
            <Pressable
              style={styles.versePopupScrim}
              onPress={() => setReflectVersePopup(null)}
            >
              <Pressable
                style={[styles.versePopupCard, { backgroundColor: colors.background, borderColor: colors.tabBarBorder }]}
                onPress={() => {}}
              >
                <Text style={[styles.versePopupRef, { color: colors.accent }]}>
                  {reflectVersePopup.label}
                </Text>
                <ScrollView
                  style={styles.versePopupScroll}
                  contentContainerStyle={{ paddingBottom: 4 }}
                  showsVerticalScrollIndicator={false}
                >
                  {reflectVersePopup.lines.map(line => (
                    <WrapText
                      key={line.verse}
                      style={[styles.versePopupText, { color: colors.text }]}
                      segments={[
                        { text: `${line.verse} `, style: [styles.versePopupVerseNum, { color: colors.accent }] },
                        { text: line.text },
                      ]}
                    />
                  ))}
                </ScrollView>
                <Pressable
                  onPress={() => setReflectVersePopup(null)}
                  style={({ pressed }) => [
                    styles.versePopupClose,
                    { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Text style={[styles.versePopupCloseText, { color: colors.accent }]}>Close</Text>
                </Pressable>
              </Pressable>
            </Pressable>
          )}
        </KeyboardAvoidingView>
        {/* Guest-limit upsell host for the Reflect sheet — same reason as the
            ExplanationSheet's: a root-level Modal can't present over this one
            on iOS, so the upsell must live inside it. */}
        <AccountUpsellModal />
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
          accessible={false}
          onPress={() => {
            setTranslationPickerVisible(false);
            setShowMoreTranslations(false);
          }}
        >
          <View style={[styles.translationSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.translationSheetTitle, { color: colors.textSecondary }]}>
              BIBLE VERSION
            </Text>
            {visibleTranslations.map(({ label, value, description }) => {
              const active = translation === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => {
                    setTranslation(value);
                    setTranslationPickerVisible(false);
                    setShowMoreTranslations(false);
                  }}
                  style={({ pressed }) => [
                    styles.translationRow,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={styles.translationRowText}>
                    <Text style={[styles.translationRowLabel, { color: active ? colors.accent : colors.text }]}>
                      {label}
                    </Text>
                    <Text style={[styles.translationRowName, { color: colors.textSecondary }]} numberOfLines={1}>
                      {description}
                    </Text>
                  </View>
                  {active && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                </Pressable>
              );
            })}
            {!showMoreTranslations && hasHiddenTranslations(BIBLE_TRANSLATIONS) && (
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

  // Journey reading bar
  journeyBar: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 20,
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
    paddingHorizontal: 10,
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
  readerPreviewStack: {
    gap: 6,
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
  readerControlNote: {
    fontSize: 13,
    lineHeight: 18,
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
  markNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginRight: 22,
    marginTop: 2,
    marginBottom: 12,
  },
  markDash: {
    width: 12,
    height: 1.5,
    borderRadius: 1,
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
  // Dotted note underline: a 2pt clip window over a taller dotted-bordered
  // box, so only the box's top edge (one dotted rule) is visible.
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
  heading: {
    marginTop: 18,
    marginBottom: 8,
  },
  headingMajor: {
    marginTop: 26,
    marginBottom: 10,
  },
  headingRef: {
    marginTop: 4,
    marginBottom: 12,
  },
  headingRefAttached: {
    marginTop: -6,
    marginBottom: 10,
  },
  verseNumber: {
    fontFamily: 'Newsreader_600SemiBold',
    marginRight: 5,
  },
  // Paragraph-layout note marker: an inline cell after the span's last word
  // (which keeps its trailing space), the pencil centered on the line box so
  // it sits level with the text.
  inlineNoteHit: {
    justifyContent: 'center',
    marginRight: 7,
  },
  // One cell per word; the trailing space lives inside the cell so neighbouring
  // cells touch and their decoration layers form one continuous stroke per line.
  wordCell: {
    position: 'relative',
  },
  numberedCell: {
    flexDirection: 'row',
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
  passageFocusScroll: {
    flex: 1,
  },
  passageFocus: {
    // flexGrow (not flex) so a short passage still centers vertically while a
    // long one expands past the viewport and scrolls instead of clipping.
    flexGrow: 1,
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
  // Attribution colophon between the last verse and the Prev/Next bar. The
  // list container is full-bleed (rows self-inset), so the inset must live
  // here; centered so the required legalese reads as quiet furniture, not a
  // stray paragraph.
  copyrightLine: {
    fontFamily: 'SourceSerif4_400Regular',
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
    marginHorizontal: 40,
    marginTop: 22,
    opacity: 0.75,
  },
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
  // ── Reflection modal ──
  reflectBody: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 26,
  },
  reflectProgressTrack: {
    width: '100%',
    height: 3,
    overflow: 'hidden',
  },
  reflectProgressFill: {
    height: '100%',
  },
  reflectReference: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  reflectQuestion: {
    fontSize: 20,
    lineHeight: 27,
    textAlign: 'center',
    fontFamily: 'SourceSerif4_400Regular',
    marginBottom: 24,
  },
  // The tappable "verse 6" inside a reflection question.
  reflectVerseLink: {
    fontFamily: 'SourceSerif4_600SemiBold',
    textDecorationLine: 'underline',
  },
  versePopupScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(31, 24, 18, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  versePopupCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '60%',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 16,
  },
  versePopupRef: {
    fontSize: 12,
    letterSpacing: 1.5,
    fontFamily: 'SourceSerif4_600SemiBold',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  versePopupScroll: {
    flexGrow: 0,
  },
  versePopupText: {
    fontSize: 18,
    lineHeight: 28,
    fontFamily: 'SourceSerif4_400Regular',
    marginBottom: 6,
  },
  versePopupVerseNum: {
    fontSize: 12,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  versePopupClose: {
    alignSelf: 'flex-end',
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  versePopupCloseText: {
    fontSize: 14,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  reflectTakeawayText: {
    fontSize: 20,
    lineHeight: 31,
    textAlign: 'center',
    fontFamily: 'SourceSerif4_400Regular',
  },
  reflectInput: {
    minHeight: 180,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    lineHeight: 25,
    fontFamily: 'SourceSerif4_400Regular',
  },
  reflectFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 20,
  },
  reflectSecondaryButton: {
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  reflectSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  reflectPrimaryButton: {
    minHeight: 46,
    borderRadius: 999,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  reflectPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
  },
  reflectStepError: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 14,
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
