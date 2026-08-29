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

  const walk = (nodes: unknown) => {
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
      const marked =
        (typeof attrs.verseId === 'string' ? verseNumberFrom(attrs.verseId) : null) ??
        (typeof attrs.vid === 'string' ? verseNumberFrom(attrs.vid) : null);
      if (marked != null) current = marked;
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
      if (node.items) walk(node.items);
    }
  };
  walk(content);

  // The KJV text carries its 1611 pilcrows (¶) inline at paragraph starts;
  // the paragraph structure is delivered as blocks, so the glyph is dropped.
  const clean = (parts: string[]) => parts.join(' ').replace(/¶/g, ' ').replace(/\s+/g, ' ').trim();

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
