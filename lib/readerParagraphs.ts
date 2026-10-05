// Builds what the reader's "paragraph" layout renders: a flat list of blocks —
// headings, prose paragraphs, poetry lines, stanza breaks — each paragraph
// holding runs of verse text. Two sources:
//
// 1. Real structure (`ChapterBlock[]` from the bible-chapter edge function for
//    NIV/NLT): api.bible's USFM paragraph styles, mapped here to a small set of
//    visual kinds the reader knows how to draw.
// 2. Verse-only text (bible-api.com translations): a best-effort structure —
//    poetry lines from the "\n" breaks bible-api.com keeps inside a verse, and
//    prose paragraphs cut heuristically at sentence ends (start a new paragraph
//    at the first verse after MIN_VERSES that ends a sentence, never past
//    MAX_VERSES). Breaks land on sentence ends, never mid-thought.
//
// Every block is one list item, so long chapters stay virtualized.

import type { ChapterBlock } from './bibleApi';

export type ReaderRun = {
  verse: number;
  text: string;
  // The verse's first run in the chapter shows its number; its last carries
  // the note marker. A verse spanning several blocks (prose paragraph broken
  // by a heading, or poetry lines) has one of each.
  showNumber: boolean;
  isLast: boolean;
};

export type ReaderBlock =
  // `attached`: directly follows another heading (a parallel-passage ref under
  // its section title) so it tucks up against it instead of taking its own gap.
  | { key: string; kind: 'heading'; level: HeadingLevel; text: string; attached: boolean }
  | { key: string; kind: 'blank' }
  | {
      key: string;
      kind: 'prose' | 'poetry';
      runs: ReaderRun[];
      // Extra left inset in "steps" (q2 → 1, q3 → 2); poetry lines and
      // indented prose paragraphs use it.
      indent: number;
      // Italic paragraph (psalm superscription "A psalm of David", selah…).
      italic: boolean;
      // Space below: 'none' between poetry lines; 'small' from a prose lead-in
      // into the poem it introduces ("At last!" the man exclaimed. → "This one
      // is bone…"); 'paragraph' otherwise.
      gapAfter: 'none' | 'small' | 'paragraph';
    };

export type HeadingLevel = 'section' | 'major' | 'ref' | 'minor' | 'title';

/** Slice an already-structured chapter without detaching its section headings. */
export function sliceReaderBlocks(
  blocks: readonly ReaderBlock[],
  range: { start: number; end: number } | null,
): ReaderBlock[] {
  if (!range) return [];
  const inRange = (run: ReaderRun) => run.verse >= range.start && run.verse <= range.end;
  return blocks.filter((block, i) => {
    if (block.kind === 'prose' || block.kind === 'poetry') return block.runs.some(inRange);
    // Keep furniture only when in-range text follows before another section.
    for (let j = i + 1; j < blocks.length; j++) {
      const next = blocks[j];
      if (next.kind === 'prose' || next.kind === 'poetry') return next.runs.some(inRange);
      if (next.kind === 'heading' && !next.attached) return false;
    }
    return false;
  }).map(block => (block.kind === 'prose' || block.kind === 'poetry')
    ? { ...block, runs: block.runs.filter(inRange) }
    : block);
}

const MIN_VERSES = 3;
const MAX_VERSES = 8;

// Sentence-terminal punctuation, optionally followed by closing quotes/brackets.
const SENTENCE_END_RE = /[.!?][”’"'\)\]]*$/;

export function endsSentence(text: string): boolean {
  return SENTENCE_END_RE.test(text.trim());
}

export function groupVersesIntoParagraphs<T extends { text: string }>(verses: readonly T[]): T[][] {
  const paragraphs: T[][] = [];
  let current: T[] = [];
  for (const verse of verses) {
    current.push(verse);
    if (current.length >= MAX_VERSES || (current.length >= MIN_VERSES && endsSentence(verse.text))) {
      paragraphs.push(current);
      current = [];
    }
  }
  if (current.length > 0) paragraphs.push(current);
  return paragraphs;
}

type Draft =
  | { kind: 'heading'; level: HeadingLevel; text: string }
  | { kind: 'blank' }
  | { kind: 'prose' | 'poetry'; runs: { verse: number; text: string }[]; indent: number; italic: boolean };

// USFM paragraph style → how the reader draws it.
function classify(style: string): Omit<Extract<Draft, { kind: 'prose' | 'poetry' }>, 'runs'> | { kind: 'blank' } {
  if (style === 'b') return { kind: 'blank' };
  const m = style.match(/^(q|qm|qc|qr|li|pi|mi|pmo|pmc|pmr|pm)(\d?)$/);
  if (m) {
    const base = m[1];
    const level = m[2] ? Number.parseInt(m[2], 10) : 1;
    const poetry = base === 'q' || base === 'qm' || base === 'qc' || base === 'qr';
    // Every prose style (pm "embedded", pi "indented", li list items — NLT uses
    // pm for Genesis 1's "And evening passed…" refrain) is set FLUSH, as
    // YouVersion does; only poetry lines step in by level.
    const indent = poetry ? Math.max(0, level - 1) : 0;
    return { kind: poetry ? 'poetry' : 'prose', indent, italic: false };
  }
  if (style === 'd' || style === 'sp' || style === 'cls') return { kind: 'prose', indent: 0, italic: true };
  return { kind: 'prose', indent: 0, italic: false };
}

function headingLevel(style: string): HeadingLevel {
  if (style === 'r' || style === 'mr' || style === 'sr') return 'ref';
  // Psalm superscription / speaker line: unnumbered scripture text, set italic.
  if (style === 'd' || style === 'sp') return 'title';
  if (style.startsWith('ms')) return 'major';
  // th: an NLT table's header row (Numbers 1–2, Ezra 2, Nehemiah 7).
  if (style === 'qa' || style === 's3' || style === 's4' || style === 'th') return 'minor';
  return 'section';
}

function fromRealBlocks(blocks: readonly ChapterBlock[]): Draft[] {
  const drafts: Draft[] = [];
  for (const block of blocks) {
    if (block.type === 'heading') {
      drafts.push({ kind: 'heading', level: headingLevel(block.style), text: block.text });
      continue;
    }
    const shape = classify(block.style);
    if (shape.kind === 'blank') {
      drafts.push(shape);
      continue;
    }
    if (block.runs.length === 0) continue;
    drafts.push({ ...shape, runs: block.runs.map(r => ({ verse: r.verse, text: r.text })) });
  }
  return drafts;
}

function fromVersesOnly(verses: readonly { verse: number; text: string }[]): Draft[] {
  const drafts: Draft[] = [];
  let prose: { verse: number; text: string }[] = [];
  const flushProse = () => {
    for (const group of groupVersesIntoParagraphs(prose)) {
      drafts.push({ kind: 'prose', indent: 0, italic: false, runs: group });
    }
    prose = [];
  };
  for (const v of verses) {
    const lines = v.text.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      // A verse with internal line breaks is poetry: one line per block.
      flushProse();
      for (const line of lines) drafts.push({ kind: 'poetry', indent: 0, italic: false, runs: [{ verse: v.verse, text: line }] });
    } else {
      prose.push({ verse: v.verse, text: lines[0] ?? '' });
    }
  }
  flushProse();
  return drafts;
}

// `verses` is the chapter (or the focused slice of it); `blocks` the real
// structure when the translation provides one. Runs outside `verses` are
// dropped, so a focused passage renders only its own text.
export function buildReaderBlocks(
  verses: readonly { verse: number; text: string }[],
  blocks: readonly ChapterBlock[] | null | undefined,
): ReaderBlock[] {
  const allowed = new Set(verses.map(v => v.verse));
  const drafts = (blocks && blocks.length > 0 ? fromRealBlocks(blocks) : fromVersesOnly(verses))
    .map(d => (d.kind === 'prose' || d.kind === 'poetry') ? { ...d, runs: d.runs.filter(r => allowed.has(r.verse)) } : d)
    .filter(d => !((d.kind === 'prose' || d.kind === 'poetry') && d.runs.length === 0));

  // Trim leading/trailing furniture (a heading with nothing under it in a
  // focused slice, blank lines at the edges). A blank line only matters as a
  // stanza break between poetry lines — after a prose paragraph (which already
  // carries its own gap) it would just double the space.
  const trimmed: Draft[] = [];
  for (const d of drafts) {
    const prev = trimmed[trimmed.length - 1];
    if (d.kind === 'blank' && prev?.kind !== 'poetry') continue;
    if (d.kind === 'heading' && prev?.kind === 'blank') trimmed.pop();
    trimmed.push(d);
  }
  while (trimmed.length && (trimmed[trimmed.length - 1].kind === 'blank' || trimmed[trimmed.length - 1].kind === 'heading')) trimmed.pop();
  // A blank line followed by anything but another poetry line is redundant
  // too — the stanza's last line already takes the paragraph gap.
  for (let i = trimmed.length - 1; i >= 0; i--) {
    if (trimmed[i].kind === 'blank' && trimmed[i + 1]?.kind !== 'poetry') trimmed.splice(i, 1);
  }

  const seen = new Set<number>();
  const lastIndex = new Map<number, [number, number]>();
  trimmed.forEach((d, bi) => {
    if (d.kind === 'prose' || d.kind === 'poetry') d.runs.forEach((r, ri) => lastIndex.set(r.verse, [bi, ri]));
  });

  return trimmed.map((d, bi) => {
    const key = `${bi}`;
    if (d.kind === 'heading') {
      return { key, kind: 'heading', level: d.level, text: d.text, attached: trimmed[bi - 1]?.kind === 'heading' };
    }
    if (d.kind === 'blank') return { key, kind: 'blank' };
    const next = trimmed[bi + 1];
    // A following blank line is the stanza gap itself, so the line adds none.
    const gapAfter: 'none' | 'small' | 'paragraph' =
      next?.kind === 'blank' ? 'none'
      : next?.kind === 'poetry' ? (d.kind === 'poetry' ? 'none' : 'small')
      : 'paragraph';
    const runs: ReaderRun[] = d.runs.map((r, ri) => {
      const showNumber = !seen.has(r.verse);
      seen.add(r.verse);
      const last = lastIndex.get(r.verse);
      return { verse: r.verse, text: r.text, showNumber, isLast: last?.[0] === bi && last?.[1] === ri };
    });
    return { key, kind: d.kind, runs, indent: d.indent, italic: d.italic, gapAfter };
  });
}
