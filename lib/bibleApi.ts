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
// Coalesce concurrent requests for the same chapter (e.g. a background prefetch
// racing the screen that just opened it) so a chapter is never fetched twice.
const pending = new Map<string, Promise<ChapterResponse>>();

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
  const inflight = pending.get(key);
  if (inflight) return inflight;

  const request = (async () => {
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
  })();

  pending.set(key, request);
  try {
    return await request;
  } finally {
    pending.delete(key);
  }
}

// Slice a chapter down to the focused passage. Falls back to the whole chapter
// when the slice is empty (e.g. a whole-chapter reading, where verseStart is 1
// and verseEnd is absent).
function sliceVerses(
  verses: BibleVerse[],
  verseStart: number,
  verseEnd: number | undefined,
): BibleVerse[] {
  const sliced = verses.filter(
    v => v.verse >= verseStart && (verseEnd == null || v.verse <= verseEnd),
  );
  return sliced.length ? sliced : verses;
}

// Fetch a chapter and return just the focused passage's verses in the given
// translation.
export async function fetchPassageVerses(
  bookId: string,
  chapter: number,
  verseStart: number,
  verseEnd: number | undefined,
  translation: Translation,
): Promise<BibleVerse[]> {
  const data = await fetchChapter(bookId, chapter, translation);
  return sliceVerses(data.verses, verseStart, verseEnd);
}

// Synchronous cache read: the focused passage if its chapter is already cached,
// else null. Lets a screen render a prefetched passage instantly, with no loading
// flash, instead of awaiting fetchPassageVerses.
export function getCachedPassageVerses(
  bookId: string,
  chapter: number,
  verseStart: number,
  verseEnd: number | undefined,
  translation: Translation,
): BibleVerse[] | null {
  const data = cache.get(cacheKey(bookId, chapter, translation));
  return data ? sliceVerses(data.verses, verseStart, verseEnd) : null;
}

// The focused passage's text in the given translation, joined into a clean quote
// (no verse numbers), IF its chapter is already cached — else null. The synchronous
// counterpart to the fetch in usePassageText: a prefetched verse can paint in the
// right translation on the first frame, with no bundled-KJV-then-swap flicker.
export function getCachedPassageText(
  bookId: string,
  chapter: number,
  verseStart: number,
  verseEnd: number | undefined,
  translation: Translation,
): string | null {
  const verses = getCachedPassageVerses(bookId, chapter, verseStart, verseEnd, translation);
  if (!verses || verses.length === 0) return null;
  const joined = verses.map(v => v.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
  return joined || null;
}

// Warm the chapter cache in the background so opening these passages is instant.
// Sequential (one request at a time) to avoid a burst; dedupes by chapter and
// skips anything already cached. Errors are swallowed — a failed prefetch just
// means that screen fetches on open as it did before.
export async function prefetchChapters(
  refs: { bookId: string; chapter: number }[],
  translation: Translation,
): Promise<void> {
  const seen = new Set<string>();
  for (const { bookId, chapter } of refs) {
    const k = `${bookId}:${chapter}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (hasCachedChapter(bookId, chapter, translation)) continue;
    try {
      await fetchChapter(bookId, chapter, translation);
    } catch {
      // ignore — opening the day will retry and surface any real error
    }
  }
}
