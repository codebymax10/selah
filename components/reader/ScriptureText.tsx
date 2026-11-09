import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '@/constants/Colors';
import WrapText from '@/components/WrapText';
import type { BibleVerse } from '@/lib/bibleApi';
import type { BibleReaderFont } from '@/lib/useBibleReaderSettings';
import type { HeadingLevel, ReaderRun } from '@/lib/readerParagraphs';
import type { JourneyMark } from '@/lib/journey/types';

// The reader's Scripture renderer, shared by the Bible tab and the journey day
// (which sets a book journey's chapter right on its page). Moved out of
// app/(tabs)/bible.tsx unchanged. Every row carries the 22pt reading inset on
// `verseContent`; a host with its own page padding cancels it with a negative
// horizontal margin around the rows.

export type BibleColors = typeof Colors[keyof typeof Colors];
export type ReaderTypography = { fontFamily?: string; fontSize: number; lineHeight: number };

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

export function getReaderFontFamily(font: BibleReaderFont): string | undefined {
  if (font === 'sourceSerif') return 'SourceSerif4_400Regular';
  if (font === 'newsreader') return 'Newsreader_400Regular';
  return undefined;
}

// Verse text arrives with poetry line breaks as "\n"; the reader flows every
// verse as prose, so collapse them to single spaces.
export function cleanVerseText(text: string) {
  return text.replace(/¶/g, ' ').trim().replace(/\s*\n\s*/g, ' ').replace(/ {2,}/g, ' ');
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
export function findPhraseRange(words: string[], phrase: string): [number, number] | null {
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
export function journeyGilt(colors: BibleColors): { ink: string; fill: string } {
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
export function MarkNote({ note, ink, typography, indent = 0 }: { note: string; ink: string; typography: ReaderTypography; indent?: number }) {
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
export function VerseCells({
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
export function NoteGlyph({ color, pressed }: { color: string; pressed: boolean }) {
  return (
    <View style={{ opacity: pressed ? 0.4 : 1, transform: [{ scale: pressed ? 0.85 : 1 }] }}>
      <Ionicons name="create-outline" size={15} color={color} />
    </View>
  );
}

// 'verses' layout: one verse per row, the whole row is the tap target.
export const VerseRow = React.memo(function VerseRow({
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
export const ParagraphRow = React.memo(function ParagraphRow({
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
export function HeadingRow({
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
export function getReaderItalicStyle(fontFamily: string | undefined): TextStyle {
  if (fontFamily === 'Newsreader_400Regular') return { fontFamily: 'Newsreader_400Regular_Italic' };
  return { fontStyle: 'italic' };
}

const styles = StyleSheet.create({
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
});
