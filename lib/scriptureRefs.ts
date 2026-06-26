import { BIBLE_BOOKS, type BibleBook } from '@/constants/BibleBooks';

// Splits a block of prose into plain text and the Scripture references woven
// through it ("1 Corinthians 2:1", "Psalm 23:1-3"), so the Ask answer can paint
// each reference in the accent colour and open it in the reader on tap.

export type ScriptureRef = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
};

export type AnswerSegment =
  | { type: 'text'; text: string }
  | { type: 'ref'; text: string; ref: ScriptureRef };

// Ways the model (or a reader) might name a book that aren't the canonical name.
const ALT_NAMES: Record<string, string> = {
  Psalm: 'psalms',
  'Song of Songs': 'song+of+solomon',
  Canticles: 'song+of+solomon',
  Revelations: 'revelation',
};

// Numbered books ("1 John") also appear as "First John" / "I John".
const NUM_PREFIXES: Record<string, string[]> = {
  '1': ['I', 'First'],
  '2': ['II', 'Second'],
  '3': ['III', 'Third'],
};

function buildLookup() {
  const byName = new Map<string, BibleBook>();
  const variants: string[] = [];
  const add = (variant: string, book: BibleBook) => {
    const key = variant.toLowerCase();
    if (byName.has(key)) return;
    byName.set(key, book);
    variants.push(variant);
  };

  for (const book of BIBLE_BOOKS) {
    add(book.name, book);
    const numbered = book.name.match(/^([123]) (.+)$/);
    if (numbered) {
      const [, digit, rest] = numbered;
      for (const prefix of NUM_PREFIXES[digit]) add(`${prefix} ${rest}`, book);
    }
  }
  for (const [alt, id] of Object.entries(ALT_NAMES)) {
    const book = BIBLE_BOOKS.find(b => b.id === id);
    if (book) add(alt, book);
  }
  return { byName, variants };
}

const { byName, variants } = buildLookup();

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Longest names first so "Song of Solomon" beats "Song" and "1 John" beats "John".
const NAME_PATTERN = variants
  .slice()
  .sort((a, b) => b.length - a.length)
  .map(escape)
  .join('|');

// Book name, optional trailing period (abbrev), then chapter:verse with an
// optional -range. Dashes cover hyphen, en dash and em dash.
const REF_RE = new RegExp(
  `\\b(${NAME_PATTERN})\\.?\\s+(\\d+):(\\d+)(?:\\s*[\\u2013\\u2014-]\\s*(\\d+))?`,
  'g',
);

export function parseScriptureRefs(text: string): AnswerSegment[] {
  const segments: AnswerSegment[] = [];
  let last = 0;
  REF_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = REF_RE.exec(text)) !== null) {
    const [full, name, chapterStr, verseStr, verseEndStr] = match;
    const book = byName.get(name.toLowerCase());
    const chapter = Number(chapterStr);
    const verse = Number(verseStr);
    // Leave impossible references ("Genesis 99:1") as plain prose rather than
    // colouring a typo into a dead link.
    if (!book || chapter < 1 || chapter > book.chapters || verse < 1) continue;

    if (match.index > last) {
      segments.push({ type: 'text', text: text.slice(last, match.index) });
    }
    segments.push({
      type: 'ref',
      text: full,
      ref: {
        bookId: book.id,
        bookName: book.name,
        chapter,
        verse,
        verseEnd: verseEndStr ? Number(verseEndStr) : undefined,
      },
    });
    last = match.index + full.length;
  }

  if (last < text.length) segments.push({ type: 'text', text: text.slice(last) });
  return segments;
}
