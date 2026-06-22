import type { Translation } from '@/constants/BibleBooks';

export type BibleVerse = {
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
};

export type ChapterResponse = {
  verses: BibleVerse[];
  translation_id: string;
};

const cache = new Map<string, ChapterResponse>();

// Abort a stalled request instead of leaving the reader spinning forever.
const REQUEST_TIMEOUT_MS = 10_000;

function cacheKey(bookId: string, chapter: number, translation: Translation) {
  return `${bookId}:${chapter}:${translation}`;
}

export function hasCachedChapter(bookId: string, chapter: number, translation: Translation) {
  return cache.has(cacheKey(bookId, chapter, translation));
}

export async function fetchChapter(
  bookId: string,
  chapter: number,
  translation: Translation,
): Promise<ChapterResponse> {
  const key = cacheKey(bookId, chapter, translation);
  const hit = cache.get(key);
  if (hit) return hit;

  const url = `https://bible-api.com/${bookId}+${chapter}?translation=${translation}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json() as ChapterResponse;
  // Never cache a malformed payload — every consumer maps over `verses`.
  if (!Array.isArray(data.verses) || data.verses.length === 0) {
    throw new Error('Malformed chapter response');
  }
  cache.set(key, data);
  return data;
}

// Fetch a chapter and return just the focused passage's verses in the given
// translation. Falls back to the whole chapter when the slice is empty (e.g. a
// whole-chapter reading, where verseStart is 1 and verseEnd is absent).
export async function fetchPassageVerses(
  bookId: string,
  chapter: number,
  verseStart: number,
  verseEnd: number | undefined,
  translation: Translation,
): Promise<BibleVerse[]> {
  const data = await fetchChapter(bookId, chapter, translation);
  const sliced = data.verses.filter(
    v => v.verse >= verseStart && (verseEnd == null || v.verse <= verseEnd),
  );
  return sliced.length ? sliced : data.verses;
}
