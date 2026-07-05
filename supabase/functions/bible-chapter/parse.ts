// Parser for api.bible chapter content (content-type=json): the content is a
// tree of tag/text nodes where every scripture text node carries
// attrs.verseId ("PSA.23.2"). Grouping text by verseId yields per-verse text
// for both prose and poetry (verified against live NLT Gen 1 / NIV Ps 23).
//
// Pure module (no Deno imports) so the node test runner can import it.

export type BibleVerse = {
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
};

type ContentNode = {
  type?: string;
  text?: string;
  attrs?: { verseId?: string };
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

// Flatten the content tree into BibleVerse[] in document order. Verse-number
// nodes, headings, and any other text without a verseId are naturally excluded
// (only real scripture text carries the attribute).
export function parseChapterContent(
  content: unknown,
  bookName: string,
  chapter: number,
): BibleVerse[] {
  const byVerse = new Map<number, string[]>();

  const walk = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes as ContentNode[]) {
      if (!node || typeof node !== 'object') continue;
      const verseId = node.attrs?.verseId;
      if (typeof node.text === 'string' && typeof verseId === 'string') {
        const verse = verseNumberFromId(verseId);
        if (verse != null) {
          const parts = byVerse.get(verse) ?? [];
          parts.push(node.text);
          byVerse.set(verse, parts);
        }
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
