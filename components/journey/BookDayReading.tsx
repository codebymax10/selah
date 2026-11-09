import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import WrapText from '@/components/WrapText';
import {
  HeadingRow,
  ParagraphRow,
  VerseRow,
  cleanVerseText,
  getReaderFontFamily,
  type ReaderTypography,
} from '@/components/reader/ScriptureText';
import { Colors } from '@/constants/Colors';
import { isStructuredTranslation, type Translation } from '@/constants/BibleBooks';
import { ChapterUnavailableError, fetchChapter, getCachedChapter, type ChapterResponse } from '@/lib/bibleApi';
import { buildReaderBlocks, sliceReaderBlocks, type ReaderBlock } from '@/lib/readerParagraphs';
import { useBibleReaderSettings } from '@/lib/useBibleReaderSettings';
import type { JourneyDay, JourneyMark } from '@/lib/journey/types';

// A book journey's day, between the title and the complete pill: yesterday's
// thread, the guide's intro, the WHOLE chapter set right on the page (the
// reader's own renderer, font, size and layout, with the plan's gilt marks on
// it), then the guide's wrap-up. The chapter is the point of the day; the
// guide's words only frame it. Nothing here calls the AI.

export type BookDayPalette = {
  bone: string;
  bone2: string;
  bone3: string;
  gilt: string;
  giltLine: string;
};

const NO_SELECTION: number[] = [];
const NO_HIGHLIGHTS: Record<number, string> = {};
const NO_NOTES = new Map<number, number>();
const noop = () => {};

// The reader rows carry a 22pt reading inset; the day page has its own 28pt
// padding, so pull the rows out by the inset to line the chapter up with the
// guide's text around it.
const READER_INSET = 22;

export default function BookDayReading({
  day,
  translation,
  scheme,
  p,
}: {
  day: JourneyDay;
  translation: Translation;
  scheme: 'light' | 'dark';
  p: BookDayPalette;
}) {
  const colors = Colors[scheme];
  const [settings] = useBibleReaderSettings();
  const typography = useMemo<ReaderTypography>(() => {
    const fontFamily = getReaderFontFamily(settings.font);
    return {
      ...(fontFamily ? { fontFamily } : {}),
      fontSize: settings.fontSize,
      lineHeight: settings.fontSize + settings.lineSpacing,
    };
  }, [settings.font, settings.fontSize, settings.lineSpacing]);
  const layout = isStructuredTranslation(translation) ? settings.layout : 'verses';

  // The chapter, seeded from the in-memory cache so a warmed day (the day
  // screen prefetches every day's chapter) renders with no loading flash.
  const chapterKey = `${day.bookId}|${day.chapter}|${translation}`;
  const [loaded, setLoaded] = useState<{ key: string; data: ChapterResponse } | null>(() => {
    const cached = getCachedChapter(day.bookId, day.chapter, translation);
    return cached ? { key: chapterKey, data: cached } : null;
  });
  if (loaded?.key !== chapterKey) {
    // Day or translation switched: adopt the new chapter during render, or
    // drop the old one so it can never show under the new day's title.
    const cached = getCachedChapter(day.bookId, day.chapter, translation);
    if (cached) setLoaded({ key: chapterKey, data: cached });
    else if (loaded) setLoaded(null);
  }
  const chapter = loaded?.key === chapterKey ? loaded.data : null;

  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (getCachedChapter(day.bookId, day.chapter, translation)) return;
    let cancelled = false;
    setFailure(null);
    fetchChapter(day.bookId, day.chapter, translation)
      .then(data => {
        if (cancelled) return;
        setLoaded({ key: chapterKey, data });
      })
      .catch(error => {
        if (cancelled) return;
        setFailure({
          key: chapterKey,
          message: error instanceof ChapterUnavailableError
            ? error.message
            : 'Couldn’t load today’s chapter. Check your connection and try again.',
        });
      });
    return () => { cancelled = true; };
  }, [chapterKey, day.bookId, day.chapter, translation, attempt]);
  const error = failure?.key === chapterKey && !chapter ? failure.message : null;

  // The day's verses: the whole chapter unless the plan names a range.
  const range = useMemo(
    () => ({ start: day.verseStart, end: day.verseEnd ?? Number.POSITIVE_INFINITY }),
    [day.verseStart, day.verseEnd],
  );
  const verses = useMemo(
    () => (chapter ? chapter.verses.filter(v => v.verse >= range.start && v.verse <= range.end) : []),
    [chapter, range],
  );
  // Build from the whole chapter, then slice, so an earlier section's heading
  // can't leak in above a mid-chapter range.
  const blocks = useMemo<ReaderBlock[]>(
    () => (chapter && layout === 'paragraph' ? sliceReaderBlocks(buildReaderBlocks(chapter.verses, chapter.blocks), range) : []),
    [chapter, layout, range],
  );
  const marks = useMemo(() => {
    const byVerse = new Map<number, JourneyMark[]>();
    for (const m of day.marks ?? []) byVerse.set(m.verse, [...(byVerse.get(m.verse) ?? []), m]);
    return byVerse;
  }, [day.marks]);

  const reference = `${day.bookName} ${day.chapter}`.toUpperCase();

  return (
    <View>
      {day.recap ? (
        <WrapText text={day.recap} style={[styles.recap, { color: p.bone3 }]} />
      ) : null}

      {day.intro ? (
        <WrapText text={day.intro} style={[styles.prose, { color: p.bone }]} />
      ) : null}

      {/* The chapter */}
      <View style={styles.section}>
        <View style={[styles.rule, { backgroundColor: p.giltLine }]} />
        <View style={styles.eyebrowRow}>
          <View style={[styles.tick, { backgroundColor: p.gilt }]} />
          <Text style={[styles.eyebrow, { color: p.gilt }]}>{reference}</Text>
        </View>
        {chapter ? (
          <View style={styles.passage}>
            {layout === 'paragraph'
              ? blocks.map(block => (
                  <React.Fragment key={block.key}>
                    {block.kind === 'heading' ? (
                      <HeadingRow level={block.level} text={block.text} attached={block.attached} colors={colors} typography={typography} />
                    ) : block.kind === 'blank' ? (
                      <View style={{ height: Math.round(typography.lineHeight * 0.5) }} />
                    ) : (
                      <ParagraphRow
                        kind={block.kind}
                        runs={block.runs}
                        indent={block.indent}
                        italic={block.italic}
                        gapAfter={block.gapAfter}
                        selectedVerses={NO_SELECTION}
                        highlights={NO_HIGHLIGHTS}
                        noteSpans={NO_NOTES}
                        noteEnds={NO_NOTES}
                        colors={colors}
                        typography={typography}
                        onPress={noop}
                        onOpenNote={noop}
                        marks={marks}
                      />
                    )}
                  </React.Fragment>
                ))
              : verses.map(v => (
                  <VerseRow
                    key={v.verse}
                    verse={v}
                    cleanText={cleanVerseText(v.text)}
                    isSelected={false}
                    highlightColor={null}
                    hasNote={false}
                    noted={false}
                    colors={colors}
                    typography={typography}
                    onPress={noop}
                    onOpenNote={noop}
                    marks={marks.get(v.verse) ?? null}
                  />
                ))}
            {chapter.copyright ? (
              <WrapText text={chapter.copyright} style={[styles.copyright, { color: p.bone3 }]} />
            ) : null}
          </View>
        ) : error ? (
          <View style={styles.status}>
            <WrapText text={error} style={[styles.error, { color: p.bone2 }]} />
            <Pressable onPress={() => setAttempt(n => n + 1)} hitSlop={8} style={styles.retry}>
              <Text style={[styles.retryText, { color: p.gilt }]}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.status, styles.loadingRow]}>
            <SelahSpinner size={20} color={p.gilt} />
            <Text style={[styles.loadingText, { color: p.bone3 }]}>Opening {day.bookName} {day.chapter}…</Text>
          </View>
        )}
      </View>

      {/* The guide's wrap-up: what just happened, and where the story goes next */}
      {day.explanation ? (
        <View style={styles.section}>
          <View style={[styles.rule, { backgroundColor: p.giltLine }]} />
          <WrapText text={day.explanation} style={[styles.prose, styles.wrapUp, { color: p.bone }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  recap: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15.5,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 14,
    marginHorizontal: 8,
  },
  prose: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 29, marginTop: 22 },
  wrapUp: { marginTop: 0 },
  section: { marginTop: 30 },
  rule: { height: StyleSheet.hairlineWidth, marginBottom: 22 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tick: { width: 16, height: 1.5, borderRadius: 1 },
  eyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  passage: { marginTop: 18, marginHorizontal: -READER_INSET },
  copyright: {
    fontFamily: 'SourceSerif4_400Regular',
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
    marginHorizontal: 40,
    marginTop: 14,
    opacity: 0.75,
  },
  status: { marginTop: 18 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  loadingText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15 },
  error: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, lineHeight: 22 },
  retry: { marginTop: 10 },
  retryText: { fontFamily: 'Newsreader_500Medium', fontSize: 15 },
});
