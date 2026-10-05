import { BOOKS } from "../bible-chapter/books.ts";
import {
  memoizeChapterLoader,
  type CanonicalChapter,
  type CanonicalVerse,
  type ChapterLoader,
} from "./canonicalScripture.ts";

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

type LoaderConfig = {
  supabaseUrl: string;
  anonKey: string;
  authHeader: string;
  fetchImpl?: FetchLike;
};

export class ChapterLoadError extends Error {}

// Served by the bible-chapter function, exactly like the app's featured
// translations (lib/bibleApi.ts PROXY_TRANSLATIONS) — so the verses the server
// verifies and quotes are the same text the reader sees. KJV moved there with
// the app's paragraph layout.
const LICENSED_TRANSLATIONS = new Set(["niv", "nlt", "kjv"]);
const PUBLIC_TRANSLATIONS = new Set([
  "web",
  "asv",
  "webbe",
  "bbe",
  "darby",
  "dra",
  "oeb-us",
  "oeb-cw",
  "ylt",
]);
const REQUEST_TIMEOUT_MS = 10_000;

function parsedChapter(value: unknown): CanonicalChapter {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ChapterLoadError("Scripture provider returned invalid data");
  }
  const rawVerses = (value as { verses?: unknown }).verses;
  if (!Array.isArray(rawVerses) || rawVerses.length < 1) {
    throw new ChapterLoadError("Scripture provider returned no verses");
  }
  const verses: CanonicalVerse[] = [];
  for (const raw of rawVerses) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const verse = (raw as { verse?: unknown }).verse;
    const text = (raw as { text?: unknown }).text;
    if (!Number.isInteger(verse) || (verse as number) < 1) continue;
    if (typeof text !== "string" || !text.trim()) continue;
    verses.push({ verse: verse as number, text: text.trim() });
  }
  if (verses.length < 1) {
    throw new ChapterLoadError("Scripture provider returned malformed verses");
  }
  return { verses };
}

async function loadChapterFromProvider(
  config: Required<LoaderConfig>,
  bookId: string,
  chapter: number,
  translation: string,
): Promise<CanonicalChapter> {
  const book = Object.hasOwn(BOOKS, bookId) ? BOOKS[bookId] : undefined;
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    throw new ChapterLoadError("Scripture location is invalid");
  }
  if (
    !LICENSED_TRANSLATIONS.has(translation) &&
    !PUBLIC_TRANSLATIONS.has(translation)
  ) {
    throw new ChapterLoadError("Scripture translation is unsupported");
  }

  const licensed = LICENSED_TRANSLATIONS.has(translation);
  // A one-chapter book's "jude+1" reads as VERSE 1 on bible-api.com, so those
  // go through the whole-chapter data endpoint (mirrors lib/bibleApi.ts).
  const url = licensed
    ? `${config.supabaseUrl}/functions/v1/bible-chapter`
    : book.chapters === 1
    ? `https://bible-api.com/data/${translation}/${book.osis}/${chapter}`
    : `https://bible-api.com/${bookId}+${chapter}?translation=${translation}`;
  let response: Response;
  try {
    response = await config.fetchImpl(url, licensed
      ? {
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Authorization: config.authHeader,
          apikey: config.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bookId, chapter, translation }),
      }
      : { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw new ChapterLoadError("Scripture provider could not be reached");
  }
  if (!response.ok) {
    throw new ChapterLoadError("Scripture provider rejected the chapter");
  }
  try {
    return parsedChapter(await response.json());
  } catch (error) {
    if (error instanceof ChapterLoadError) throw error;
    throw new ChapterLoadError("Scripture provider returned invalid JSON");
  }
}

export function createChapterLoader(config: LoaderConfig): ChapterLoader {
  const fetchImpl = config.fetchImpl ?? fetch;
  const complete: Required<LoaderConfig> = { ...config, fetchImpl };
  return memoizeChapterLoader((bookId, chapter, translation) =>
    loadChapterFromProvider(complete, bookId, chapter, translation)
  );
}
