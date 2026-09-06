import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

// RN 0.81 New Arch (iOS) intermittently mis-measures a multiline custom-font
// (Newsreader / SourceSerif4) <Text>: a wrapped line drops from paint while its
// height is still reserved, or the whole block lays out as one clipped line —
// and onTextLayout under-reports the same way, so it can't be detected. This is
// the app-wide dodge (see CLAUDE.md): every word is its own single-line <Text>
// inside a flexWrap row, so nothing ever needs per-line measurement.
//
// Drop-in: pass the SAME style the plain <Text> used. Layout-ish props
// (margins, width/maxWidth, flex, textAlign, background…) are lifted onto the
// wrapping views automatically; only typography lands on each word. Hard
// newlines become row breaks and a blank line becomes an empty row, so
// paragraph text renders faithfully.
//
// CAUTION: the wrapping row needs a DEFINITE width. Inside a chain of
// content-sized parents (alignItems:'center' columns), Yoga measures the row
// single-line, then wraps it at the clamped width without growing its height —
// the wrapped lines paint over whatever follows (onboarding "FIRST HELP" bug).
// Give the style (or a parent) alignSelf:'stretch' and center via textAlign.
//
// For text with inline spans (tappable refs, italic words), pass `segments`
// instead of `text`. Adjacent segments not separated by whitespace stay inside
// ONE word <Text> (as nested spans), so a style boundary can never introduce a
// line-break opportunity mid-word ("Policy" + ".").
//
// numberOfLines has no per-word equivalent: `maxLines` clamps by row height
// (maxLines × lineHeight, overflow hidden) — same cut, minus the "…". Pass
// `ellipsis` to restore it: word frames are measured with onLayout (plain
// flexbox frames — only text-LINE measurement is broken on New Arch), the text
// is re-rendered cut at the last word that leaves room, and a "…" follows it
// inline. Assumes left-aligned text (the cut is computed from measured x
// positions, which shift under center/right justification).

export type WrapSegment = {
  text: string;
  style?: StyleProp<TextStyle>;
  onPress?: () => void;
};

type Piece = { text: string; style?: StyleProp<TextStyle>; onPress?: () => void };
type Word = Piece[];

// Props that must live on the wrapping view, not on every word — a margin on
// the word style would repeat per word, a maxWidth would clamp single words.
const OUTER_KEYS = new Set([
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
  'marginHorizontal', 'marginVertical', 'marginStart', 'marginEnd',
  'padding', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
  'paddingHorizontal', 'paddingVertical', 'paddingStart', 'paddingEnd',
  'width', 'maxWidth', 'minWidth', 'height', 'maxHeight', 'minHeight',
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
  'backgroundColor', 'borderRadius', 'opacity',
]);

function splitStyle(style: StyleProp<TextStyle>): {
  word: TextStyle;
  outer: ViewStyle;
  justify: ViewStyle['justifyContent'];
} {
  const flat = StyleSheet.flatten(style) ?? {};
  const word: Record<string, unknown> = {};
  const outer: Record<string, unknown> = {};
  let justify: ViewStyle['justifyContent'] = 'flex-start';
  for (const [key, value] of Object.entries(flat)) {
    if (key === 'textAlign') {
      justify = value === 'center' ? 'center' : value === 'right' ? 'flex-end' : 'flex-start';
    } else if (OUTER_KEYS.has(key)) {
      outer[key] = value;
    } else {
      word[key] = value;
    }
  }
  return { word: word as TextStyle, outer: outer as ViewStyle, justify };
}

// Split segments into lines of words. Whitespace separates words; '\n' starts a
// new line; a segment boundary with no whitespace continues the current word.
function toLines(segments: WrapSegment[]): Word[][] {
  const lines: Word[][] = [[]];
  let word: Word = [];
  const flushWord = () => {
    if (word.length) lines[lines.length - 1].push(word);
    word = [];
  };
  for (const seg of segments) {
    const parts = String(seg.text ?? '').split('\n');
    parts.forEach((part, i) => {
      if (i > 0) {
        flushWord();
        lines.push([]);
      }
      for (const chunk of part.split(/(\s+)/)) {
        if (!chunk) continue;
        if (/^\s+$/.test(chunk)) flushWord();
        else word.push({ text: chunk, style: seg.style, onPress: seg.onPress });
      }
    });
  }
  flushWord();
  return lines;
}

type WordFrame = { x: number; y: number; w: number; row: number };

export default function WrapText({
  text,
  segments,
  style,
  containerStyle,
  maxLines,
  ellipsis,
  leading,
  allowFontScaling,
  maxFontSizeMultiplier,
}: {
  text?: string;
  segments?: WrapSegment[];
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  maxLines?: number;
  // With maxLines: when the clamp cuts content off, truncate to the last word
  // that fits and render a "…" inline right after it.
  ellipsis?: boolean;
  // Rendered as the first item of the first row — e.g. a fixed-width spacer
  // clearing an overlaid drop cap.
  leading?: React.ReactNode;
  allowFontScaling?: boolean;
  maxFontSizeMultiplier?: number;
}) {
  const { word: wordStyle, outer, justify } = splitStyle(style);
  const lines = toLines(segments ?? [{ text: text ?? '' }]);
  const lineHeight =
    wordStyle.lineHeight ??
    (typeof wordStyle.fontSize === 'number' ? Math.round(wordStyle.fontSize * 1.45) : undefined);
  const clampHeight = maxLines && lineHeight ? maxLines * lineHeight : null;
  const clamp = clampHeight
    ? ({ maxHeight: clampHeight, overflow: 'hidden' } as const)
    : null;
  const measurable = !!(ellipsis && clampHeight && lineHeight);

  const frames = useRef<(WordFrame | undefined)[]>([]);
  const rowYs = useRef<(number | undefined)[]>([]);
  const contentSize = useRef({ h: 0, w: 0 });
  const raf = useRef<number | null>(null);
  useEffect(() => () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
  }, []);

  // cut: NaN = still measuring · Infinity = fits, no "…" · n = words 0..n + "…"
  const sig = `${maxLines}|${text ?? ''}|${(segments ?? []).map(s => s.text).join('')}`;
  const [measured, setMeasured] = useState({ sig, cut: NaN });
  if (measured.sig !== sig) {
    // New content: forget the old cut and re-measure (render-time reset).
    frames.current = [];
    rowYs.current = [];
    contentSize.current = { h: 0, w: 0 };
    setMeasured({ sig, cut: NaN });
  }
  const cut = measured.sig === sig ? measured.cut : NaN;
  const measuring = measurable && Number.isNaN(cut);
  const sliceAt = measurable && Number.isFinite(cut) ? cut : null;
  // Only words that could possibly be on a visible line need frames — far more
  // words per line than a phone can fit, so long clipped tails go unmeasured.
  const measureCap = measuring ? (maxLines as number) * 20 : 0;

  // onLayout events arrive as a burst; compute once they settle.
  const schedule = () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      if (!clampHeight || !lineHeight || contentSize.current.h === 0) return;
      if (contentSize.current.h <= clampHeight + 1) {
        setMeasured({ sig, cut: Infinity });
        return;
      }
      let last = -1;
      frames.current.forEach((f, i) => {
        if (!f) return;
        const rowY = rowYs.current[f.row];
        if (rowY == null) return;
        if (rowY + f.y + lineHeight <= clampHeight + 2) last = i;
      });
      if (last < 0) return;
      // Walk back until the line has room for the "…" after the cut word.
      const dotsWidth = typeof wordStyle.fontSize === 'number' ? wordStyle.fontSize : 15;
      let cutAt = last;
      while (cutAt > 0) {
        const f = frames.current[cutAt];
        if (f && contentSize.current.w - (f.x + f.w) >= dotsWidth) break;
        cutAt--;
      }
      setMeasured({ sig, cut: cutAt });
    });
  };

  let wordCount = 0;
  const rows = lines.map((words, lineIndex) => {
    const start = wordCount;
    wordCount += words.length;
    if (sliceAt != null && start > sliceAt) return null;
    if (words.length === 0) {
      // A blank line (e.g. the gap between paragraphs) keeps its height.
      return <View key={lineIndex} style={{ height: lineHeight }} />;
    }
    const shown = sliceAt != null && sliceAt < start + words.length - 1
      ? words.slice(0, sliceAt - start + 1)
      : words;
    const ellipsisHere = sliceAt != null && sliceAt >= start && sliceAt < start + words.length;
    return (
      <View
        key={lineIndex}
        style={[styles.row, { justifyContent: justify }]}
        onLayout={measuring && start < measureCap
          ? (e: LayoutChangeEvent) => {
              rowYs.current[lineIndex] = e.nativeEvent.layout.y;
              schedule();
            }
          : undefined}
      >
        {lineIndex === 0 ? leading : null}
        {shown.map((pieces, wordIndex) => {
          const globalIndex = start + wordIndex;
          const space = wordIndex === words.length - 1 ? '' : ' ';
          const onLayout = measuring && globalIndex < measureCap
            ? (e: LayoutChangeEvent) => {
                const l = e.nativeEvent.layout;
                frames.current[globalIndex] = { x: l.x, y: l.y, w: l.width, row: lineIndex };
                schedule();
              }
            : undefined;
          if (pieces.length === 1) {
            const p = pieces[0];
            return (
              <Text
                key={wordIndex}
                style={[wordStyle, p.style]}
                onPress={p.onPress}
                onLayout={onLayout}
                suppressHighlighting={p.onPress ? true : undefined}
                allowFontScaling={allowFontScaling}
                maxFontSizeMultiplier={maxFontSizeMultiplier}
              >
                {p.text + space}
              </Text>
            );
          }
          // A word assembled from several segments (a style boundary with
          // no whitespace around it) stays ONE unbreakable <Text>, with the
          // segment styles as nested spans.
          return (
            <Text
              key={wordIndex}
              style={wordStyle}
              onLayout={onLayout}
              allowFontScaling={allowFontScaling}
              maxFontSizeMultiplier={maxFontSizeMultiplier}
            >
              {pieces.map((p, pieceIndex) => (
                <Text
                  key={pieceIndex}
                  style={p.style}
                  onPress={p.onPress}
                  suppressHighlighting={p.onPress ? true : undefined}
                >
                  {p.text}
                </Text>
              ))}
              {space}
            </Text>
          );
        })}
        {ellipsisHere && (
          <Text style={wordStyle} allowFontScaling={allowFontScaling} maxFontSizeMultiplier={maxFontSizeMultiplier}>…</Text>
        )}
      </View>
    );
  });

  return (
    <View style={[outer, clamp, containerStyle]}>
      {measurable ? (
        <View
          onLayout={measuring
            ? (e: LayoutChangeEvent) => {
                contentSize.current = {
                  h: e.nativeEvent.layout.height,
                  w: e.nativeEvent.layout.width,
                };
                schedule();
              }
            : undefined}
        >
          {rows}
        </View>
      ) : (
        rows
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
});
