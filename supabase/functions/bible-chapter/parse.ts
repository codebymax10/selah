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

type ContentNode = {
  name?: string;
  type?: string;
  text?: string;
  attrs?: { verseId?: string; number?: string; sid?: string; vid?: string };
  items?: ContentNode[];
};

// "GEN.1.5" → 5. A merged-verse range id ("GEN.1.1-GEN.1.2") maps to its FIRST
// verse number so the merged text lands on one row instead of vanishing.
function verseNumberFromId(verseId: string): number | null {
  const first = verseId.split('-')[0];
  const last = first.split('.').pop() ?? '';
  const num = Number.parseInt(last, 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

// "GEN 1:27" / "27" (verse-tag number or sid/vid ref) → 27.
function verseNumberFromRef(ref: string): number | null {
  const match = ref.match(/(\d+)\s*$/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

// Flatten the content tree into BibleVerse[] in document order. Headings and
// notes are excluded upstream; printed verse-number digits live inside "verse"
// milestone tags, which set the current verse but are never descended into.
export function parseChapterContent(
  content: unknown,
  bookName: string,
  chapter: number,
): BibleVerse[] {
  const byVerse = new Map<number, string[]>();
  let current: number | null = null;

  const walk = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes as ContentNode[]) {
      if (!node || typeof node !== 'object') continue;
      const attrs = node.attrs ?? {};
      if (node.name === 'verse') {
        // Verse milestone: its items are the printed number, not scripture.
        const num =
          (typeof attrs.number === 'string' ? verseNumberFromRef(attrs.number) : null) ??
          (typeof attrs.sid === 'string' ? verseNumberFromRef(attrs.sid) : null);
        if (num != null) current = num;
        continue;
      }
      const marked =
        (typeof attrs.verseId === 'string' ? verseNumberFromId(attrs.verseId) : null) ??
        (typeof attrs.vid === 'string' ? verseNumberFromRef(attrs.vid) : null);
      if (marked != null) current = marked;
      if (typeof node.text === 'string' && current != null) {
        const parts = byVerse.get(current) ?? [];
        parts.push(node.text);
        byVerse.set(current, parts);
      }
      if (node.items) walk(node.items);
    }
  };
  walk(content);

  const verses: BibleVerse[] = [];
  for (const [verse, parts] of byVerse) {
    const text = parts.join(' ').replace(/\s+/g, ' ').trim();
    if (text) verses.push({ book_name: bookName, chapter, verse, text });
  }
  return verses;
}
