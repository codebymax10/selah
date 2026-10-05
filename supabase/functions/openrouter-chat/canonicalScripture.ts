import { BOOKS, type BookEntry } from "../bible-chapter/books.ts";

export type ScriptureSource = {
  bookId: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  verseNumbers?: number[];
};

export type CanonicalVerse = {
  verse: number;
  text: string;
};

export type CanonicalChapter = {
  verses: CanonicalVerse[];
};

export type CanonicalPassage = {
  bookId: string;
  bookName: string;
  chapter: number;
  reference: string;
  text: string;
  verseNumbers: number[];
};

export type ChapterLoader = (
  bookId: string,
  chapter: number,
  translation: string,
) => Promise<CanonicalChapter>;

export class ScriptureResolutionError extends Error {}

const TRANSLATIONS = new Set([
  "niv",
  "nlt",
  "web",
  "kjv",
  "asv",
  "webbe",
  "bbe",
  "darby",
  "dra",
  "oeb-us",
  "oeb-cw",
  "ylt",
]);

const BOOK_BY_NAME = new Map(
  Object.entries(BOOKS).map(([bookId, book]) => [book.name, { bookId, book }] as const),
);

function positiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}

function formatVerseRuns(numbers: number[]): string {
  const runs: string[] = [];
  let start = numbers[0];
  let previous = numbers[0];
  for (const number of numbers.slice(1)) {
    if (number === previous + 1) {
      previous = number;
      continue;
    }
    runs.push(start === previous ? `${start}` : `${start}-${previous}`);
    start = number;
    previous = number;
  }
  runs.push(start === previous ? `${start}` : `${start}-${previous}`);
  return runs.join(", ");
}

function canonicalSource(value: ScriptureSource): {
  source: ScriptureSource;
  book: BookEntry;
} {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ScriptureResolutionError("Scripture source is invalid");
  }
  const book = Object.hasOwn(BOOKS, value.bookId) ? BOOKS[value.bookId] : undefined;
  if (!book) throw new ScriptureResolutionError("Scripture book is invalid");
  if (
    !positiveInteger(value.chapter) ||
    value.chapter > book.chapters
  ) {
    throw new ScriptureResolutionError("Scripture chapter is invalid");
  }

  const hasRange = value.verseStart != null || value.verseEnd != null;
  const hasExplicit = value.verseNumbers != null;
  if (hasRange && hasExplicit) {
    throw new ScriptureResolutionError("Scripture selection is ambiguous");
  }
  if (value.verseEnd != null && value.verseStart == null) {
    throw new ScriptureResolutionError("Scripture range is invalid");
  }
  if (hasRange) {
    if (!positiveInteger(value.verseStart)) {
      throw new ScriptureResolutionError("Scripture starting verse is invalid");
    }
    const end = value.verseEnd ?? value.verseStart;
    if (!positiveInteger(end) || end < value.verseStart) {
      throw new ScriptureResolutionError("Scripture ending verse is invalid");
    }
    return {
      source: { ...value, verseEnd: end },
      book,
    };
  }
  if (hasExplicit) {
    if (
      !Array.isArray(value.verseNumbers) ||
      value.verseNumbers.length < 1 ||
      value.verseNumbers.length > 200 ||
      value.verseNumbers.some((number) => !positiveInteger(number))
    ) {
      throw new ScriptureResolutionError("Scripture verse selection is invalid");
    }
    const verseNumbers = [...new Set(value.verseNumbers)].sort((a, b) => a - b);
    return {
      source: { ...value, verseNumbers },
      book,
    };
  }
  return { source: { bookId: value.bookId, chapter: value.chapter }, book };
}

export function parseCanonicalReference(reference: string): ScriptureSource | null {
  const clean = reference.trim();
  const entry = [...BOOK_BY_NAME.entries()]
    .sort(([left], [right]) => right.length - left.length)
    .find(([name]) => clean.startsWith(`${name} `));
  if (!entry) return null;

  const [bookName, { bookId, book }] = entry;
  const location = clean.slice(bookName.length + 1);
  const match = location.match(/^(\d+)(?::(.+))?$/);
  if (!match) return null;
  const chapter = Number(match[1]);
  if (!positiveInteger(chapter) || chapter > book.chapters) return null;
  if (!match[2]) return { bookId, chapter };

  const pieces = match[2].split(",").map((piece) => piece.trim());
  if (pieces.some((piece) => !/^\d+(?:\s*[-–—]\s*\d+)?$/.test(piece))) {
    return null;
  }
  const verseNumbers: number[] = [];
  for (const piece of pieces) {
    const [startText, endText] = piece.split(/\s*[-–—]\s*/);
    const start = Number(startText);
    const end = endText ? Number(endText) : start;
    if (
      !positiveInteger(start) ||
      !positiveInteger(end) ||
      end < start ||
      end > 200
    ) {
      return null;
    }
    for (let verse = start; verse <= end; verse += 1) verseNumbers.push(verse);
  }
  const unique = [...new Set(verseNumbers)].sort((a, b) => a - b);
  if (unique.length < 1 || unique.length > 200) return null;
  if (pieces.length === 1) {
    return {
      bookId,
      chapter,
      verseStart: unique[0],
      verseEnd: unique[unique.length - 1],
    };
  }
  return { bookId, chapter, verseNumbers: unique };
}

export async function resolveCanonicalPassage(
  sourceValue: ScriptureSource,
  translation: string,
  loadChapter: ChapterLoader,
): Promise<CanonicalPassage> {
  if (!TRANSLATIONS.has(translation)) {
    throw new ScriptureResolutionError("Scripture translation is invalid");
  }
  const { source, book } = canonicalSource(sourceValue);
  let chapter: CanonicalChapter;
  try {
    chapter = await loadChapter(source.bookId, source.chapter, translation);
  } catch {
    throw new ScriptureResolutionError("Scripture chapter could not be loaded");
  }
  if (!chapter || !Array.isArray(chapter.verses) || chapter.verses.length < 1) {
    throw new ScriptureResolutionError("Scripture chapter is empty");
  }

  const byNumber = new Map<number, CanonicalVerse>();
  for (const verse of chapter.verses) {
    if (
      !positiveInteger(verse?.verse) ||
      typeof verse.text !== "string" ||
      !verse.text.trim()
    ) {
      continue;
    }
    byNumber.set(verse.verse, { verse: verse.verse, text: verse.text.trim() });
  }
  const allVerses = [...byNumber.values()].sort((a, b) => a.verse - b.verse);
  if (allVerses.length < 1) {
    throw new ScriptureResolutionError("Scripture chapter is malformed");
  }

  let selected: CanonicalVerse[];
  let reference: string;
  if (source.verseNumbers) {
    selected = source.verseNumbers.map((number) => byNumber.get(number)).filter(
      (verse): verse is CanonicalVerse => verse != null,
    );
    if (selected.length !== source.verseNumbers.length) {
      throw new ScriptureResolutionError("A selected Scripture verse does not exist");
    }
    reference = `${book.name} ${source.chapter}:${formatVerseRuns(source.verseNumbers)}`;
  } else if (source.verseStart != null) {
    const end = source.verseEnd ?? source.verseStart;
    if (!byNumber.has(source.verseStart) || !byNumber.has(end)) {
      throw new ScriptureResolutionError("A Scripture range endpoint does not exist");
    }
    selected = allVerses.filter(
      (verse) => verse.verse >= source.verseStart! && verse.verse <= end,
    );
    reference = end === source.verseStart
      ? `${book.name} ${source.chapter}:${source.verseStart}`
      : `${book.name} ${source.chapter}:${source.verseStart}-${end}`;
  } else {
    selected = allVerses;
    reference = `${book.name} ${source.chapter}`;
  }

  return {
    bookId: source.bookId,
    bookName: book.name,
    chapter: source.chapter,
    reference,
    text: selected.map((verse) => `${verse.verse}. ${verse.text}`).join("\n"),
    verseNumbers: selected.map((verse) => verse.verse),
  };
}

export function memoizeChapterLoader(loadChapter: ChapterLoader): ChapterLoader {
  const pending = new Map<string, Promise<CanonicalChapter>>();
  return (bookId, chapter, translation) => {
    const key = `${translation}:${bookId}:${chapter}`;
    const existing = pending.get(key);
    if (existing) return existing;
    const request = loadChapter(bookId, chapter, translation);
    pending.set(key, request);
    return request;
  };
}
