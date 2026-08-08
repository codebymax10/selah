import { BIBLE_BOOKS, type BibleBook } from '../constants/BibleBooks.ts';

// Splits a block of prose into plain text and the Scripture references woven
// through it ("1 Corinthians 2:1", "Psalm 23:1-3", "Phil 4:6", "Psalm 23"), so
// the Ask answer can paint each reference in the accent colour and open it in
// the reader on tap. Matching is case-sensitive on purpose: it keeps ordinary
// words ("mark", "acts", "job", "ex") from turning into links.

export type ScriptureRef = {
  bookId: string;
  bookName: string;
  chapter: number;
  // Absent for a chapter-only reference ("Psalm 23") — open the chapter, no
  // verse highlight.
  verse?: number;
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

// Standard short forms, keyed by book id. Only unambiguous, capitalised
// abbreviations — nothing that doubles as an English word.
const ABBREVS: Record<string, string[]> = {
  genesis: ['Gen'],
  exodus: ['Exod', 'Ex'],
  leviticus: ['Lev'],
  numbers: ['Num'],
  deuteronomy: ['Deut'],
  joshua: ['Josh'],
  judges: ['Judg'],
  '1+samuel': ['1 Sam'],
  '2+samuel': ['2 Sam'],
  '1+kings': ['1 Kgs'],
  '2+kings': ['2 Kgs'],
  '1+chronicles': ['1 Chron', '1 Chr'],
  '2+chronicles': ['2 Chron', '2 Chr'],
  nehemiah: ['Neh'],
  esther: ['Esth', 'Est'],
  psalms: ['Psa', 'Ps'],
  proverbs: ['Prov'],
  ecclesiastes: ['Eccl', 'Ecc'],
  'song+of+solomon': ['Song'],
  isaiah: ['Isa'],
  jeremiah: ['Jer'],
  lamentations: ['Lam'],
  ezekiel: ['Ezek'],
  daniel: ['Dan'],
  hosea: ['Hos'],
  obadiah: ['Obad'],
  micah: ['Mic'],
  nahum: ['Nah'],
  habakkuk: ['Hab'],
  zephaniah: ['Zeph'],
  haggai: ['Hag'],
  zechariah: ['Zech'],
  malachi: ['Mal'],
  matthew: ['Matt', 'Mt'],
  mark: ['Mk'],
  luke: ['Lk'],
  john: ['Jn'],
  romans: ['Rom'],
  '1+corinthians': ['1 Cor'],
  '2+corinthians': ['2 Cor'],
  galatians: ['Gal'],
  ephesians: ['Eph'],
  philippians: ['Phil', 'Php'],
  colossians: ['Col'],
  '1+thessalonians': ['1 Thess', '1 Thes'],
  '2+thessalonians': ['2 Thess', '2 Thes'],
  '1+timothy': ['1 Tim'],
  '2+timothy': ['2 Tim'],
  titus: ['Tit'],
  philemon: ['Philem', 'Phlm'],
  hebrews: ['Heb'],
  james: ['Jas'],
  '1+peter': ['1 Pet'],
  '2+peter': ['2 Pet'],
  '1+john': ['1 Jn'],
  '2+john': ['2 Jn'],
  '3+john': ['3 Jn'],
  revelation: ['Rev'],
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
    for (const abbrev of ABBREVS[book.id] ?? []) add(abbrev, book);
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

// Dashes cover hyphen, en dash and em dash.
const DASH = '\\u2013\\u2014-';

// Book name, optional trailing period (abbrev), then a number — either
// chapter:verse (with an optional -verse range) or a bare chapter (with an
// optional -chapter range, e.g. "Psalm 23-24", kept in the link text but
// opened at the first chapter).
const REF_RE = new RegExp(
  `\\b(${NAME_PATTERN})\\.?\\s+(\\d+)(?::(\\d+)(?:\\s*[${DASH}]\\s*(\\d+))?|\\s*[${DASH}]\\s*(\\d+)(?!:))?`,
  'g',
);

type AllowedPassage = Pick<ScriptureRef, 'bookId' | 'chapter' | 'verse'>;

function isAllowedReference(
  reference: ScriptureRef,
  allowedPassages: readonly AllowedPassage[],
): boolean {
  if (reference.verse == null) {
    return allowedPassages.some((passage) =>
      passage.bookId === reference.bookId &&
      passage.chapter === reference.chapter &&
      passage.verse == null
    );
  }
  const end = reference.verseEnd ?? reference.verse;
  if (end < reference.verse) return false;
  for (let verse = reference.verse; verse <= end; verse += 1) {
    if (!allowedPassages.some((passage) =>
      passage.bookId === reference.bookId &&
      passage.chapter === reference.chapter &&
      passage.verse === verse
    )) {
      return false;
    }
  }
  return true;
}

export function parseScriptureRefs(
  text: string,
  allowedPassages: readonly AllowedPassage[],
): AnswerSegment[] {
  const segments: AnswerSegment[] = [];
  let last = 0;
  REF_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = REF_RE.exec(text)) !== null) {
    const [full, name, numStr, verseStr, verseEndStr, chapterEndStr] = match;
    const book = byName.get(name.toLowerCase());
    if (!book) continue;

    const num = Number(numStr);
    let chapter: number;
    let verse: number | undefined;
    let verseEnd: number | undefined;
    if (verseStr) {
      chapter = num;
      verse = Number(verseStr);
      verseEnd = verseEndStr ? Number(verseEndStr) : undefined;
    } else if (book.chapters === 1) {
      // In a single-chapter book the bare number names a verse ("Jude 4").
      chapter = 1;
      verse = num;
      verseEnd = chapterEndStr ? Number(chapterEndStr) : undefined;
    } else {
      // Chapter-only ("Psalm 23"); a trailing chapter range stays in the link
      // text but the tap opens the first chapter.
      chapter = num;
    }

    // Leave impossible references ("Genesis 99:1") as plain prose rather than
    // colouring a typo into a dead link.
    if (chapter < 1 || chapter > book.chapters || (verse !== undefined && verse < 1)) continue;
    const reference = { bookId: book.id, bookName: book.name, chapter, verse, verseEnd };
    // The gateway inserts only canonical citations tied to its supplied passage
    // IDs. Keep old or tampered references visible as prose, but never turn one
    // into navigation unless the answer's saved supporting passages back it.
    if (!isAllowedReference(reference, allowedPassages)) continue;

    if (match.index > last) {
      segments.push({ type: 'text', text: text.slice(last, match.index) });
    }
    segments.push({
      type: 'ref',
      text: full,
      ref: reference,
    });
    last = match.index + full.length;
  }

  if (last < text.length) segments.push({ type: 'text', text: text.slice(last) });
  return segments;
}
