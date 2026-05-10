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
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json() as ChapterResponse;
  cache.set(key, data);
  return data;
}
