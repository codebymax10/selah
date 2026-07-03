import React from 'react';
import {
  StyleSheet,
  Text,
  View,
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
// For text with inline spans (tappable refs, italic words), pass `segments`
// instead of `text`. Adjacent segments not separated by whitespace stay inside
// ONE word <Text> (as nested spans), so a style boundary can never introduce a
// line-break opportunity mid-word ("Policy" + ".").
//
// numberOfLines has no per-word equivalent: `maxLines` clamps by row height
// (maxLines × lineHeight, overflow hidden) — same cut, minus the "…".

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

export default function WrapText({
  text,
  segments,
  style,
  containerStyle,
  maxLines,
  leading,
  allowFontScaling,
}: {
  text?: string;
  segments?: WrapSegment[];
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  maxLines?: number;
  // Rendered as the first item of the first row — e.g. a fixed-width spacer
  // clearing an overlaid drop cap.
  leading?: React.ReactNode;
  allowFontScaling?: boolean;
}) {
  const { word: wordStyle, outer, justify } = splitStyle(style);
  const lines = toLines(segments ?? [{ text: text ?? '' }]);
  const lineHeight =
    wordStyle.lineHeight ??
    (typeof wordStyle.fontSize === 'number' ? Math.round(wordStyle.fontSize * 1.45) : undefined);
  const clamp =
    maxLines && lineHeight
      ? ({ maxHeight: maxLines * lineHeight, overflow: 'hidden' } as const)
      : null;

  return (
    <View style={[outer, clamp, containerStyle]}>
      {lines.map((words, lineIndex) =>
        words.length === 0 ? (
          // A blank line (e.g. the gap between paragraphs) keeps its height.
          <View key={lineIndex} style={{ height: lineHeight }} />
        ) : (
          <View key={lineIndex} style={[styles.row, { justifyContent: justify }]}>
            {lineIndex === 0 ? leading : null}
            {words.map((pieces, wordIndex) => {
              const space = wordIndex === words.length - 1 ? '' : ' ';
              if (pieces.length === 1) {
                const p = pieces[0];
                return (
                  <Text
                    key={wordIndex}
                    style={[wordStyle, p.style]}
                    onPress={p.onPress}
                    suppressHighlighting={p.onPress ? true : undefined}
                    allowFontScaling={allowFontScaling}
                  >
                    {p.text + space}
                  </Text>
                );
              }
              // A word assembled from several segments (a style boundary with
              // no whitespace around it) stays ONE unbreakable <Text>, with the
              // segment styles as nested spans.
              return (
                <Text key={wordIndex} style={wordStyle} allowFontScaling={allowFontScaling}>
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
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
});
