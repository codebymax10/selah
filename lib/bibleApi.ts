import AsyncStorage from '@react-native-async-storage/async-storage';
// Relative + extension (not '@/'): node's test runner resolves runtime imports
// only this way (the alias works for type-only imports, which node erases).
import { BIBLE_TRANSLATIONS, type Translation } from '../constants/BibleBooks.ts';
import { selectAvailablePassageVerses } from './selectPassageVerses.ts';
// Relative with an explicit extension (not the '@/' alias) so node's
// type-stripping test runner can resolve this runtime import — the '@/' alias
// only works for type-only imports, which node erases.
import { SEED_CHAPTERS } from './bibleChapterSeed.ts';
import { tidyScriptureSpacing } from './scriptureSpacing.ts';
import { ChapterNotPrefetchedError, ChapterUnavailableError } from './chapterErrors.ts';

export { ChapterNotPrefetchedError, ChapterUnavailableError };

export type BibleVerse = {
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
};

// Typographic structure of a chapter (paragraphs, poetry lines, stanza breaks,
// section headings) — the reader's "paragraph" layout renders these. Present
// for translations served by the bible-chapter edge function (NIV/NLT, parsed
// from api.bible's USFM styles); absent for bible-api.com texts, where the
// reader derives a best-effort structure (see lib/readerParagraphs.ts).
export type ChapterRun = { verse: number; text: string };
export type ChapterBlock =
  | { type: 'heading'; style: string; text: string }
  | { type: 'para'; style: string; runs: ChapterRun[] };

export type ChapterResponse = {
  verses: BibleVerse[];
  blocks?: ChapterBlock[];
  translation_id: string;
  // Publisher notice for licensed translations (NIV / NLT via api.bible); the
  // reader must display it with the chapter. Absent for public-domain texts.
  copyright?: string;
};

// Translations served by the bible-chapter edge function (which owns the
// api.bible key and a permanent server-side chapter cache) — the featured
// NLT / NIV / KJV, with paragraph structure. Everything else fetches straight
// from the keyless bible-api.com.
const PROXY_TRANSLATIONS: ReadonlySet<Translation> = new Set(
  BIBLE_TRANSLATIONS.filter(t => t.structured).map(t => t.value),
);

const cache = new Map<string, ChapterResponse>();
// Coalesce concurrent requests for the same chapter (e.g. a background prefetch
// racing the screen that just opened it) so a chapter is never fetched twice.
// In-flight requests, deduped by chapter. A prefetch is served cache-only by
// the proxy, so a real read that finds a prefetch in flight waits for it and
// then fetches for itself if the prefetch came up empty.
const pending = new Map<string, { promise: Promise<ChapterResponse>; prefetch: boolean }>();

export type FetchChapterOptions = { prefetch?: boolean };

// Abort a stalled request instead of leaving the reader spinning forever.
const REQUEST_TIMEOUT_MS = 10_000;

// On-disk chapter cache. Scripture text is identical for every account, so these
// keys are GLOBAL (not run through scopedStorageKey) — one cached copy serves all
// users and survives account switches and deletion. A chapter read once is a
// fast disk read (~tens of ms) on every later cold launch instead of a ~1s
// network fetch. The index bounds total stored chapters (oldest evicted) so the
// cache can't grow without limit on heavy cross-translation reading.
// v2: v1 held NLT/NIV chapters with silently missing poetry verses (the
// bible-chapter parser dropped verses whose api.bible text nodes carry no
// verseId — e.g. NLT Gen 1:27). The bump discards those poisoned copies; the
// orphaned v1 keys are just dead weight AsyncStorage never reads again.
// v3: NIV/NLT copies gain `blocks` (paragraph structure); v2 copies lack them,
// so the reader's paragraph layout would fall back to guessed breaks forever.
const DISK_PREFIX = 'bible_chapter_v3:';
const DISK_INDEX_KEY = 'bible_chapter_index_v3';
// 150 × ~12 KB structured chapters ≈ 1.8 MB. Android's AsyncStorage database
// defaults to 6 MB for the WHOLE app (raised to 50 MB by
// plugins/withAndroidAsyncStorageSize, but keep the cache small regardless):
// once it fills, every write fails silently — highlights and notes included.
const DISK_CAP = 150;
// The v1/v2 copies were never read again but still occupied the same database
// (up to 400 chapters each). Remove them once; the flag key makes it one-shot.
const LEGACY_DISK_PREFIXES = ['bible_chapter_v1:', 'bible_chapter_v2:'];
const LEGACY_INDEX_KEYS = ['bible_chapter_index_v1', 'bible_chapter_index_v2'];
const LEGACY_PURGED_KEY = 'bible_chapter_legacy_purged_v3';
let legacyPurge: Promise<void> | null = null;

function purgeLegacyDiskCache(): Promise<void> {
  if (!legacyPurge) {
    legacyPurge = (async () => {
      try {
        if (await AsyncStorage.getItem(LEGACY_PURGED_KEY)) return;
        const keys = await AsyncStorage.getAllKeys();
        const stale = keys.filter(
          k => LEGACY_DISK_PREFIXES.some(prefix => k.startsWith(prefix)) || LEGACY_INDEX_KEYS.includes(k),
        );
        if (stale.length) await AsyncStorage.multiRemove(stale);
        await AsyncStorage.setItem(LEGACY_PURGED_KEY, 'true');
      } catch {
        // Try again on the next persist.
        legacyPurge = null;
      }
    })();
  }
  return legacyPurge;
}

// Seed the bundled chapters (Genesis 1, the first-launch landing) so the very
// first Bible open paints real scripture on the first frame — no fetch, no
// spinner. Seeds are never written back to disk; they live in memory only.
for (const { key, data } of SEED_CHAPTERS) {
  if (!cache.has(key)) cache.set(key, tidyChapter(data));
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

// Licensed (api.bible) chapters cached before the server parser fix carry
// stray spaces around styled words ("the Lord ."); tidy every copy we serve.
function tidyChapter(data: ChapterResponse): ChapterResponse {
  return {
    ...data,
    verses: data.verses.map(v => ({ ...v, text: tidyScriptureSpacing(v.text) })),
    blocks: data.blocks?.map(b => b.type === 'heading'
      ? { ...b, text: tidyScriptureSpacing(b.text) }
      : { ...b, runs: b.runs.map(r => ({ ...r, text: tidyScriptureSpacing(r.text) })) }),
  };
}

function isValidChapter(data: unknown): data is ChapterResponse {
  return (
    !!data &&
    Array.isArray((data as ChapterResponse).verses) &&
    (data as ChapterResponse).verses.length > 0
  );
}

// A licensed-translation copy is only complete with its paragraph structure;
// one saved without (fetched before the server produced blocks) is treated as
// missing so it re-fetches once instead of rendering guessed paragraphs forever.
function isComplete(data: ChapterResponse, translation: Translation): boolean {
  return !PROXY_TRANSLATIONS.has(translation) || Array.isArray(data.blocks);
}

// NLT table chapters whose verse numbers a server parser fix corrected (Oct
// 2026): a table's first rows were filed under the NEXT verse — Numbers 1 put
// Reuben in verse 6 instead of 5. A copy saved before the fix lacks that row in
// its real verse, so it is re-fetched (the server copy is already corrected).
const RENUMBERED_TABLE_CHAPTERS: Record<string, { verse: number; row: string }> = {
  'numbers:1:nlt': { verse: 5, row: 'Reuben' },
  'numbers:2:nlt': { verse: 3, row: 'Judah' },
};

async function readChapterFromDisk(key: string, translation: Translation): Promise<ChapterResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(DISK_PREFIX + key);
    if (!raw) return null;
    const data = JSON.parse(raw) as ChapterResponse;
    // Older builds cached one-chapter books (Jude, Obadiah…) as just verse 1.
    if (data?.verses?.length === 1 && SINGLE_CHAPTER_BOOK_CODES[key.split(':')[0]]) return null;
    const renumbered = RENUMBERED_TABLE_CHAPTERS[key];
    if (renumbered && !data?.verses?.find(v => v.verse === renumbered.verse)?.text.includes(renumbered.row)) return null;
    if (!isValidChapter(data) || !isComplete(data, translation)) return null;
    return PROXY_TRANSLATIONS.has(translation) ? tidyChapter(data) : data;
  } catch {
    return null;
  }
}

// Persists run one at a time: the index is read-modify-write, and neighbour
// prefetches / search fan-out persist concurrently. Overlapping runs dropped
// the loser's key from the index while its blob stayed on disk — un-evictable.
let persistQueue: Promise<void> = Promise.resolve();

function persistChapterToDisk(key: string, data: ChapterResponse): Promise<void> {
  const run = persistQueue.then(() => writeChapterToDisk(key, data));
  persistQueue = run.catch(() => {});
  return run;
}

async function writeChapterToDisk(key: string, data: ChapterResponse) {
  try {
    await purgeLegacyDiskCache();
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

// bible-api.com allows ~15 requests per 30s per IP. Each chapter turn used to
// cost three (the read plus both neighbours), and a journey warms every day at
// once, so a few quick turns tripped the limit and the reader showed "Unable to
// load chapter". Speculative fetches now spend at most half the window and
// stand down while the service is pushing back; a real read that is refused
// waits out the window once instead of failing.
const PUBLIC_WINDOW_MS = 30_000;
const PUBLIC_PREFETCH_BUDGET = 7;
const PUBLIC_BACKOFF_MS = 3_000;
const publicRequestTimes: number[] = [];
let publicBackoffUntil = 0;

function publicPrefetchAllowed(now: number): boolean {
  while (publicRequestTimes.length && now - publicRequestTimes[0] > PUBLIC_WINDOW_MS) publicRequestTimes.shift();
  return now >= publicBackoffUntil && publicRequestTimes.length < PUBLIC_PREFETCH_BUDGET;
}

const SINGLE_CHAPTER_BOOK_CODES: Record<string, string> = {
  obadiah: 'OBA',
  philemon: 'PHM',
  '2+john': '2JN',
  '3+john': '3JN',
  jude: 'JUD',
};

// /data/{translation}/{book}/{chapter} names the book `book`, not `book_name`.
function fromDataEndpoint(raw: unknown, translation: Translation): ChapterResponse {
  const verses = (raw as { verses?: unknown })?.verses;
  if (!Array.isArray(verses)) return { verses: [], translation_id: translation };
  return {
    translation_id: translation,
    verses: verses.map((v: { book?: string; book_name?: string; chapter: number; verse: number; text: string }) => ({
      book_name: v.book_name ?? v.book ?? '',
      chapter: v.chapter,
      verse: v.verse,
      text: v.text,
    })),
  };
}

async function fetchPublic(url: string): Promise<Response> {
  publicRequestTimes.push(Date.now());
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchChapterFromNetwork(
  bookId: string,
  chapter: number,
  translation: Translation,
  options: FetchChapterOptions,
): Promise<ChapterResponse> {
  if (PROXY_TRANSLATIONS.has(translation)) {
    // Lazy import: the proxy pulls in lib/supabase (and through it
    // react-native), which the node test runner that imports this file
    // cannot resolve. Only the niv/nlt path ever loads it.
    const { fetchProxyChapter } = await import('./bibleChapterProxy.ts');
    return tidyChapter(await fetchProxyChapter(bookId, chapter, translation, options));
  }
  // bible-api.com texts have no quota to protect: a prefetch is a plain fetch.
  // A one-chapter book's "jude+1" reads as VERSE 1, so those go through the
  // whole-chapter data endpoint instead.
  const singleChapterCode = SINGLE_CHAPTER_BOOK_CODES[bookId];
  const url = singleChapterCode
    ? `https://bible-api.com/data/${translation}/${singleChapterCode}/${chapter}`
    : `https://bible-api.com/${bookId}+${chapter}?translation=${translation}`;
  if (options.prefetch && !publicPrefetchAllowed(Date.now())) {
    throw new ChapterNotPrefetchedError();
  }
  let res = await fetchPublic(url);
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get('retry-after'));
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 8_000)
      : PUBLIC_BACKOFF_MS;
    publicBackoffUntil = Date.now() + waitMs;
    if (options.prefetch) throw new ChapterNotPrefetchedError();
    await new Promise(resolve => setTimeout(resolve, waitMs));
    res = await fetchPublic(url);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = singleChapterCode
    ? fromDataEndpoint(await res.json(), translation)
    : await res.json() as ChapterResponse;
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
  const fromDisk = await readChapterFromDisk(key, translation);
  if (fromDisk) {
    cache.set(key, fromDisk);
    return true;
  }
  return false;
}

// `prefetch` marks speculative warming: licensed translations are then served
// from the server cache only (never an upstream api.bible call, never a slot of
// the daily caps) and a miss rejects with ChapterNotPrefetchedError.
export async function fetchChapter(
  bookId: string,
  chapter: number,
  translation: Translation,
  options: FetchChapterOptions = {},
): Promise<ChapterResponse> {
  const key = cacheKey(bookId, chapter, translation);
  const hit = cache.get(key);
  if (hit) return hit;
  const inflight = pending.get(key);
  if (inflight) {
    if (inflight.prefetch && !options.prefetch) {
      // Let the prefetch finish (it may land the chapter), then read for real.
      try {
        return await inflight.promise;
      } catch {
        const landed = cache.get(key);
        if (landed) return landed;
      }
    } else {
      return inflight.promise;
    }
  }

  const request = (async () => {
    // Disk before network: a chapter read once paints instantly on later launches.
    const fromDisk = await readChapterFromDisk(key, translation);
    if (fromDisk) {
      cache.set(key, fromDisk);
      return fromDisk;
    }
    const data = await fetchChapterFromNetwork(bookId, chapter, translation, options);
    cache.set(key, data);
    persistChapterToDisk(key, data);
    return data;
  })();

  const entry = { promise: request, prefetch: !!options.prefetch };
  pending.set(key, entry);
  try {
    return await request;
  } finally {
    if (pending.get(key) === entry) pending.delete(key);
  }
}

// The chapter loaded, but the current translation has none of the requested
// verses (different verse numbering). Distinct from a network failure so a
// screen can say so instead of "check your connection" — a retry can't fix it.
export class PassageUnavailableError extends Error {
  constructor(translation: Translation) {
    super(`This reading is not in the ${translation.toUpperCase()} text.`);
    this.name = 'PassageUnavailableError';
  }
}

// Fetch a chapter and return the focused passage's verses in the given
// translation. A missing endpoint narrows to the verses the translation has;
// only a range with none of them fails (closed — never a substitute verse).
export async function fetchPassageVerses(
  bookId: string,
  chapter: number,
  verseStart: number,
  verseEnd: number | undefined,
  translation: Translation,
): Promise<BibleVerse[]> {
  const data = await fetchChapter(bookId, chapter, translation);
  const selected = selectAvailablePassageVerses(data.verses, verseStart, verseEnd);
  if (!selected) throw new PassageUnavailableError(translation);
  return selected;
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
  return data
    ? selectAvailablePassageVerses(data.verses, verseStart, verseEnd)
    : null;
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
      await fetchChapter(bookId, chapter, translation, { prefetch: true });
    } catch {
      // ignore — opening the day will fetch for real and surface any error
    }
  }
}
