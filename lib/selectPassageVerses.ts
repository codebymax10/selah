export function selectPassageVerses<T extends { verse: number }>(
  verses: readonly T[],
  verseStart: number,
  verseEnd?: number,
): T[] | null {
  if (!Number.isInteger(verseStart) || verseStart < 1) return null;
  if (
    verseEnd != null &&
    (!Number.isInteger(verseEnd) || verseEnd < verseStart)
  ) {
    return null;
  }

  if (!verses.some(verse => verse.verse === verseStart)) return null;
  if (
    verseEnd != null &&
    !verses.some(verse => verse.verse === verseEnd)
  ) {
    return null;
  }

  const selected = verses.filter(
    verse => verse.verse >= verseStart && (verseEnd == null || verse.verse <= verseEnd),
  );
  return selected.length > 0 ? selected : null;
}
