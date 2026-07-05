import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Translation } from '@/constants/BibleBooks';
// Relative with an explicit extension (not the '@/' alias) so node's
// type-stripping test runner can resolve this runtime import — the '@/' alias
// only works for type-only imports, which node erases.
import { SEED_CHAPTERS } from './bibleChapterSeed.ts';

export type BibleVerse = {
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
};

export type ChapterResponse = {
  verses: BibleVerse[];
  translation_id: string;
  // Publisher notice for licensed translations (NIV / NLT via api.bible); the
  // reader must display it with the chapter. Absent for public-domain texts.
  copyright?: string;
};

// Licensed translations served by the bible-chapter edge function (which owns
// the api.bible key and a permanent server-side chapter cache). Everything
// else fetches straight from the keyless bible-api.com.
const PROXY_TRANSLATIONS: ReadonlySet<Translation> = new Set(['niv', 'nlt']);

const cache = new Map<string, ChapterResponse>();
// Coalesce concurrent requests for the same chapter (e.g. a background prefetch
// racing the screen that just opened it) so a chapter is never fetched twice.
const pending = new Map<string, Promise<ChapterResponse>>();

// Abort a stalled request instead of leaving the reader spinning forever.
const REQUEST_TIMEOUT_MS = 10_000;

// On-disk chapter cache. Scripture text is identical for every account, so these
// keys are GLOBAL (not run through scopedStorageKey) — one cached copy serves all
// users and survives account switches and deletion. A chapter read once is a
// fast disk read (~tens of ms) on every later cold launch instead of a ~1s
// network fetch. The index bounds total stored chapters (oldest evicted) so the
// cache can't grow without limit on heavy cross-translation reading.
const DISK_PREFIX = 'bible_chapter_v1:';
const DISK_INDEX_KEY = 'bible_chapter_index_v1';
const DISK_CAP = 400;

// Seed the bundled chapters (Genesis 1, the first-launch landing) so the very
// first Bible open paints real scripture on the first frame — no fetch, no
// spinner. Seeds are never written back to disk; they live in memory only.
for (const { key, data } of SEED_CHAPTERS) {
  if (!cache.has(key)) cache.set(key, data);
}

function cacheKey(bookId: string, chapter: number, translation: Translation) {
  return `${bookId}:${chapter}:${translation}`;
}

export function hasCachedChapter(bookId: string, chapter: number, translation: Translation) {
  return cache.has(cacheKey(bookId, chapter, translation));
}

// The in-memory chapter, if present, with no fetch — lets a screen seed its
// initial render state synchronously and skip the loading spinner entirely.
export function getCachedChapter(
  bookId: string,
  chapter: number,
  translation: Translation,
): ChapterResponse | null {
  return cache.get(cacheKey(bookId, chapter, translation)) ?? null;
}

function isValidChapter(data: unknown): data is ChapterResponse {
  return (
    !!data &&
    Array.isArray((data as ChapterResponse).verses) &&
    (data as ChapterResponse).verses.length > 0
  );
}

async function readChapterFromDisk(key: string): Promise<ChapterResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(DISK_PREFIX + key);
    if (!raw) return null;
    const data = JSON.parse(raw) as ChapterResponse;
    return isValidChapter(data) ? data : null;
  } catch {
    return null;
  }
}

async function persistChapterToDisk(key: string, data: ChapterResponse) {
  try {
    await AsyncStorage.setItem(DISK_PREFIX + key, JSON.stringify(data));
    const raw = await AsyncStorage.getItem(DISK_INDEX_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const next = [key, ...list.filter(k => k !== key)];
    const kept = next.slice(0, DISK_CAP);
    const evicted = next.slice(DISK_CAP);
    await AsyncStorage.setItem(DISK_INDEX_KEY, JSON.stringify(kept));
    if (evicted.length) {
      await AsyncStorage.multiRemove(evicted.map(k => DISK_PREFIX + k));
    }
  } catch {
    // A failed persist just means this chapter re-fetches next cold launch.
  }
}

async function fetchChapterFromNetwork(
  bookId: string,
  chapter: number,
  translation: Translation,
): Promise<ChapterResponse> {
  if (PROXY_TRANSLATIONS.has(translation)) {
    // Lazy import: the proxy pulls in lib/supabase (and through it
    // react-native), which the node test runner that imports this file
    // cannot resolve. Only the niv/nlt path ever loads it.
    const { fetchProxyChapter } = await import('./bibleChapterProxy.ts');
    return fetchProxyChapter(bookId, chapter, translation);
  }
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
  if (!isValidChapter(data)) throw new Error('Malformed chapter response');
  return data;
}

// Warm the in-memory cache from disk without ever hitting the network. Used at
// boot to preload the reader's last-read chapter so the Bible tab opens with no
// spinner. Returns true if the chapter is now in memory.
export async function warmChapterFromDisk(
  bookId: string,
  chapter: number,
  translation: Translation,
): Promise<boolean> {
  const key = cacheKey(bookId, chapter, translation);
  if (cache.has(key)) return true;
  const fromDisk = await readChapterFromDisk(key);
  if (fromDisk) {
    cache.set(key, fromDisk);
    return true;
  }
  return false;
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
    // Disk before network: a chapter read once paints instantly on later launches.
    const fromDisk = await readChapterFromDisk(key);
    if (fromDisk) {
      cache.set(key, fromDisk);
      return fromDisk;
    }
    const data = await fetchChapterFromNetwork(bookId, chapter, translation);
    cache.set(key, data);
    persistChapterToDisk(key, data);
    return data;
  })();

  pending.set(key, request);
  try {
    return await request;
  } finally {
    pending.delete(key);
  }
}

// Slice a chapter down to the focused passage. A model-supplied verseStart can
// run past the end of the chapter (e.g. "verse 25" of a 6-verse psalm); clamp it
// back to the last verse so the reader still gets a real, focused passage instead
// of silently being shown the whole chapter. Falls back to the whole chapter only
// if nothing matches at all (e.g. an empty/garbled chapter response).
function sliceVerses(
  verses: BibleVerse[],
  verseStart: number,
  verseEnd: number | undefined,
): BibleVerse[] {
  if (!verses.length) return verses;
  const lastVerse = verses[verses.length - 1].verse;
  const start = Math.min(verseStart, lastVerse);
  const sliced = verses.filter(
    v => v.verse >= start && (verseEnd == null || v.verse <= verseEnd),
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
