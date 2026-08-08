// The verse range a curated passage points at. A passage with no verseEnd is a
// SINGLE verse, so its end resolves to its own start — NOT left undefined. Passing
// undefined through to fetchPassageVerses asks for verseStart..end-of-chapter,
// which spilled an entire chapter into a one-verse card (Home "Anxious" rendered
// all of Deuteronomy 31 instead of just 31:8).
//
// Kept dependency-free (no imports) so it stays unit-testable outside the RN
// module graph.
export function passageVerseRange(passage: { verse: number; verseEnd?: number }): {
  start: number;
  end: number;
} {
  return { start: passage.verse, end: passage.verseEnd ?? passage.verse };
}
