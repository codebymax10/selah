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

export async function fetchChapter(
  bookId: string,
  chapter: number,
  translation: Translation,
): Promise<ChapterResponse> {
  const url = `https://bible-api.com/${bookId}+${chapter}?translation=${translation}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<ChapterResponse>;
}
