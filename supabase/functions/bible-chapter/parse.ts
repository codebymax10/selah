// Parser for api.bible chapter content (content-type=json). Most scripture
// text nodes carry attrs.verseId ("PSA.23.2"), but NLT poetry paragraphs
// (qm1/qm2 etc.) emit BARE text nodes — the verse is marked only by a "verse"
// milestone tag (attrs.number, present because the upstream request sets
// include-verse-numbers=true) and/or a paragraph-level attrs.vid ("GEN 1:27").
// The first poetry paragraph of a verse can lack even the vid (live NLT Gen
// 1:27), so the walker is STATEFUL: milestones/verseIds/vids set the current
// verse in document order, and bare text joins whichever verse is current.
//
// Pure module (no Deno imports) so the node test runner can import it.

export type BibleVerse = {
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
};

// The chapter's typographic structure, in document order — what the reader's
// "paragraph" layout renders. One block per USFM paragraph: a `para` block
// carries its USFM style (p/m/pm = prose, q1/q2/qm1… = poetry lines, b =
// stanza break, d = psalm title…) and its text split into runs by verse; a
// `heading` block is a section title (s1/s2/ms…) or parallel reference (r/mr).
// The client decides how each style looks; the server only preserves it.
export type ChapterRun = { verse: number; text: string };
export type ChapterBlock =
  | { type: 'heading'; style: string; text: string }
  | { type: 'para'; style: string; runs: ChapterRun[] };

// `d` (psalm superscription — "A psalm of David.") and `sp` (speaker line in
// Song of Songs / Job) are unnumbered text: they carry no verse marker, so as
// paragraphs their text would be lost (or glued to a neighbouring verse).
// Treating them as headings keeps them on the page, outside verse text.
const HEADING_STYLES = new Set([
  's', 's1', 's2', 's3', 's4', 'ms', 'ms1', 'ms2', 'ms3', 'mr', 'r', 'sr', 'qa', 'sp', 'd',
]);

const CELL_SEPARATOR = '—';
const ROW_END = '\u0001';
// Rows end with ROW_END; between two rows of one verse it becomes "; ", and at
// the end of a verse or a row's own block it is dropped. A cell separator left
// dangling by an empty cell goes with it.
const ROW_END_TAIL = /(?:\s*—)*\s*\u0001[\s\u0001—]*$/;
const ROW_END_GAP = /(?:\s*—)*\s*\u0001[\s\u0001]*/g;

export function isHeadingStyle(style: string): boolean {
  return HEADING_STYLES.has(style);
}

type ContentNode = {
  name?: string;
  type?: string;
  text?: string;
  attrs?: { verseId?: string; number?: string; sid?: string; vid?: string; style?: string };
  items?: ContentNode[];
};

// Every verse marker — "GEN.1.5", "GEN 1:27", "27" — reduces to its trailing
// number. A bridged verse ("GEN.1.1-GEN.1.2", "GEN 1:1-2", "1-2") always maps to
// its FIRST verse number so the merged text lands on one row instead of
// vanishing: reading the range's LAST number instead would leave a hole at the
// first verse, and since parsed chapters go into a permanent server cache that
// hole would be served to every reader forever. One function so the verseId,
// sid/vid and verse-tag paths can never disagree about which end wins.
function verseNumberFrom(ref: string): number | null {
  const first = ref.split('-')[0];
  const match = first.match(/(\d+)\s*$/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

// Flatten the content tree in document order into (a) BibleVerse[] — every
// verse's full text — and (b) the paragraph/heading blocks. Notes are excluded
// upstream; printed verse-number digits live inside "verse" milestone tags,
// which set the current verse but are never descended into. Heading text never
// joins a verse (it has no verseId, and the stateful walker would otherwise
// glue it onto whichever verse is current).
export function parseChapter(
  content: unknown,
  bookName: string,
  chapter: number,
): { verses: BibleVerse[]; blocks: ChapterBlock[] } {
  const byVerse = new Map<number, string[]>();
  const rawBlocks: (
    | { type: 'heading'; style: string; parts: string[] }
    | { type: 'para'; style: string; runs: { verse: number; parts: string[] }[] }
  )[] = [];
  let current: number | null = null;
  let block: (typeof rawBlocks)[number] | null = null;

  const appendText = (text: string) => {
    if (block?.type === 'heading') {
      block.parts.push(text);
      return;
    }
    if (current == null) return;
    const parts = byVerse.get(current) ?? [];
    parts.push(text);
    byVerse.set(current, parts);
    if (!block) {
      // Stray text outside any paragraph tag: give it an implicit prose block.
      block = { type: 'para', style: 'p', runs: [] };
      rawBlocks.push(block);
    }
    const last = block.runs[block.runs.length - 1];
    if (last && last.verse === current) last.parts.push(text);
    else block.runs.push({ verse: current, parts: [text] });
  };

  // inTable: NLT tables tag their header and first rows with the NEXT verse's
  // verseId (Numbers 1 puts Reuben, verse 5, under NUM.1.6), while the verse
  // milestones inside the rows sit where the print edition numbers them. In a
  // table only milestones move the verse, so rows before the first milestone
  // stay with the verse the table continues.
  const walk = (nodes: unknown, inTable = false) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes as ContentNode[]) {
      if (!node || typeof node !== 'object') continue;
      const attrs = node.attrs ?? {};
      if (node.name === 'verse') {
        // Verse milestone: its items are the printed number, not scripture.
        const num =
          (typeof attrs.number === 'string' ? verseNumberFrom(attrs.number) : null) ??
          (typeof attrs.sid === 'string' ? verseNumberFrom(attrs.sid) : null);
        if (num != null) current = num;
        continue;
      }
      const marked = inTable ? null :
        (typeof attrs.verseId === 'string' ? verseNumberFrom(attrs.verseId) : null) ??
        (typeof attrs.vid === 'string' ? verseNumberFrom(attrs.vid) : null);
      if (marked != null) current = marked;
      if (node.name === 'table') {
        walkTable(node.items);
        continue;
      }
      if (node.name === 'para') {
        const style = typeof attrs.style === 'string' ? attrs.style : 'p';
        const outer = block;
        block = isHeadingStyle(style)
          ? { type: 'heading', style, parts: [] }
          : { type: 'para', style, runs: [] };
        rawBlocks.push(block);
        walk(node.items);
        block = outer;
        continue;
      }
      if (typeof node.text === 'string') appendText(node.text);
      if (node.items) walk(node.items, inTable);
    }
  };
  // NLT sets some lists as tables (tribes and census counts in Numbers 1–2,
  // the returning families in Ezra 2 / Nehemiah 7). Walked like a paragraph,
  // every cell ran together ("Tribe Leader Number Judah Nahshon…") and the
  // implicit block a table fell into swallowed every LATER table too, so the
  // paragraph layout showed them ahead of the verses between them. Each row
  // is its own block now: a header row (th cells) is a heading — like section
  // titles it never joins verse text — and a data row a flush `tr` line.
  // Cells are joined by " — "; rows that share a verse are kept apart in the
  // verse text by a ROW_END sentinel that clean() turns into "; ".
  const walkTable = (rows: unknown) => {
    if (!Array.isArray(rows)) return;
    const outer = block;
    for (const row of rows as ContentNode[]) {
      if (!row || typeof row !== 'object' || !Array.isArray(row.items)) continue;
      const cells = (row.items as ContentNode[]).filter(c => c && typeof c === 'object');
      const header = cells.length > 0 && cells.every(c => (c.attrs?.style ?? '').startsWith('th'));
      block = header ? { type: 'heading', style: 'th', parts: [] } : { type: 'para', style: 'tr', runs: [] };
      rawBlocks.push(block);
      cells.forEach((cell, index) => {
        if (index > 0) appendText(CELL_SEPARATOR);
        walk(cell.items, true);
      });
      if (!header) appendText(ROW_END);
    }
    block = outer;
  };

  walk(content);

  // The KJV text carries its 1611 pilcrows (¶) inline at paragraph starts;
  // the paragraph structure is delivered as blocks, so the glyph is dropped.
  // Styled words (the small-caps divine name, italics) arrive as their own
  // nodes, so the space join also lands before punctuation ("the Lord .") —
  // tidyScriptureSpacing undoes exactly that (mirrors lib/scriptureSpacing.ts).
  const clean = (parts: string[]) =>
    tidyScriptureSpacing(
      parts.join(' ')
        .replace(/¶/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(ROW_END_TAIL, '')
        .replace(ROW_END_GAP, '; ')
        .trim(),
    );

  const verses: BibleVerse[] = [];
  for (const [verse, parts] of byVerse) {
    const text = clean(parts);
    if (text) verses.push({ book_name: bookName, chapter, verse, text });
  }

  const blocks: ChapterBlock[] = [];
  for (const raw of rawBlocks) {
    if (raw.type === 'heading') {
      const text = clean(raw.parts);
      if (text) blocks.push({ type: 'heading', style: raw.style, text });
      continue;
    }
    const runs: ChapterRun[] = [];
    for (const run of raw.runs) {
      const text = clean(run.parts);
      if (text) runs.push({ verse: run.verse, text });
    }
    // Keep empty `b` blocks: a stanza break is meaningful. Drop other empties.
    if (runs.length > 0 || raw.style === 'b') blocks.push({ type: 'para', style: raw.style, runs });
  }

  return { verses, blocks };
}

export function parseChapterContent(
  content: unknown,
  bookName: string,
  chapter: number,
): BibleVerse[] {
  return parseChapter(content, bookName, chapter).verses;
}

// Mirrors lib/scriptureSpacing.ts — change together. Leaves "’ ”" (the
// publishers' nested-quote spacing), spaced em-dashes and printed ellipses
// (NLT's spaced ". . .", Eph 3:1) alone.
const ELLIPSIS = /(\s*\.(?:\s*\.){2,})/;

export function tidyScriptureSpacing(text: string): string {
  return text
    .split(ELLIPSIS)
    .map((part, index) => (index % 2 ? part : tidyRun(part)))
    .join('');
}

function tidyRun(text: string): string {
  return text
    .replace(/(\S)\s+([,.;:!?)])/g, '$1$2')
    .replace(/([A-Za-z.,;:!?])\s+([’”])/g, '$1$2')
    .replace(/([“‘(])\s+/g, '$1');
}
