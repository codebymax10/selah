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

// A journey plan is verified against ONE translation when it is generated, but
// the reader can switch translations any time, and translations differ in verse
// numbering (the NIV omits Matthew 17:21, Mark 9:44, Acts 8:37…). When the
// exact endpoints are missing, show whatever verses of the requested range the
// current translation does have; null only when it has none of them.
export function selectAvailablePassageVerses<T extends { verse: number }>(
  verses: readonly T[],
  verseStart: number,
  verseEnd?: number,
): T[] | null {
  const exact = selectPassageVerses(verses, verseStart, verseEnd);
  if (exact) return exact;
  if (!Number.isInteger(verseStart) || verseStart < 1) return null;
  if (verseEnd != null && (!Number.isInteger(verseEnd) || verseEnd < verseStart)) return null;
  const selected = verses.filter(
    verse => verse.verse >= verseStart && (verseEnd == null || verse.verse <= verseEnd),
  );
  return selected.length > 0 ? selected : null;
}
