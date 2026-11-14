import type { JourneyDay } from '@/lib/journey/types';

// About how long a day takes: the passage plus the guide's intro and wrap-up,
// shown on today's card ("6 MIN") so a long chapter reads as doable.

// Verses per chapter for the road's books (Mark → Acts → Philippians). Other
// books only get a time when the day names its last verse.
const CHAPTER_VERSES: Record<string, number[]> = {
  mark: [45, 28, 35, 41, 43, 56, 37, 38, 50, 52, 33, 44, 37, 72, 47, 20],
  acts: [26, 47, 26, 37, 42, 15, 60, 40, 43, 48, 30, 25, 52, 28, 41, 40, 34, 28, 41, 38, 40, 30, 35, 27, 27, 32, 44, 31],
  philippians: [30, 30, 21, 23],
};

const WORDS_PER_VERSE = 24;
const GUIDE_WORDS = 300; // the intro, the marks and the wrap-up
const WORDS_PER_MINUTE = 230;

export function readingMinutes(day: Pick<JourneyDay, 'bookId' | 'chapter' | 'verseStart' | 'verseEnd'>): number | null {
  const lastVerse = day.verseEnd ?? CHAPTER_VERSES[day.bookId]?.[day.chapter - 1];
  if (lastVerse == null) return null;
  const verses = Math.max(1, lastVerse - day.verseStart + 1);
  return Math.max(2, Math.round((verses * WORDS_PER_VERSE + GUIDE_WORDS) / WORDS_PER_MINUTE));
}
