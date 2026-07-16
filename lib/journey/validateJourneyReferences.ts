type JourneyDayReference = {
  index: number;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
};

type ChapterWithVerseNumbers = {
  verses: { verse: number }[];
};

type ChapterLoader = (
  bookId: string,
  chapter: number,
) => Promise<ChapterWithVerseNumbers>;

export async function verifyJourneyDayReferences<
  T extends JourneyDayReference,
>(
  days: T[],
  loadChapter: ChapterLoader,
): Promise<T[]> {
  const chapterLoads = new Map<string, Promise<ChapterWithVerseNumbers>>();
  for (const day of days) {
    const key = `${day.bookId}:${day.chapter}`;
    if (!chapterLoads.has(key)) {
      chapterLoads.set(key, loadChapter(day.bookId, day.chapter));
    }
  }

  const verseNumbersByChapter = new Map<string, Set<number>>();
  await Promise.all(
    [...chapterLoads.entries()].map(async ([key, pending]) => {
      const chapter = await pending;
      verseNumbersByChapter.set(
        key,
        new Set(chapter.verses.map((verse) => verse.verse)),
      );
    }),
  );

  return days
    .filter((day) => {
      const available = verseNumbersByChapter.get(
        `${day.bookId}:${day.chapter}`,
      );
      if (!available) return false;
      const end = day.verseEnd ?? day.verseStart;
      if (end < day.verseStart) return false;
      for (let verse = day.verseStart; verse <= end; verse += 1) {
        if (!available.has(verse)) return false;
      }
      return true;
    })
    .map((day, index) => ({ ...day, index }));
}
