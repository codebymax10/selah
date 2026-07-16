type NoteSelection = {
  verse: number;
  verseEnd?: number;
  verseNumbers?: number[];
};

type VerseText = {
  verse: number;
  text: string;
};

export function noteVerseNumbers(note: NoteSelection): number[] {
  if (note.verseNumbers) {
    const exact = [...new Set(note.verseNumbers)]
      .filter(verse => Number.isInteger(verse) && verse > 0)
      .sort((a, b) => a - b);
    if (exact.length > 0) return exact;
  }

  const end = Math.max(note.verse, note.verseEnd ?? note.verse);
  return Array.from({ length: end - note.verse + 1 }, (_, index) => note.verse + index);
}

export function formatNoteVerseSelection(sorted: number[]): string {
  if (sorted.length === 0) return '';

  const runs: string[] = [];
  let start = sorted[0];
  let previous = sorted[0];
  for (const verse of sorted.slice(1)) {
    if (verse === previous + 1) {
      previous = verse;
      continue;
    }
    runs.push(start === previous ? `${start}` : `${start}-${previous}`);
    start = previous = verse;
  }
  runs.push(start === previous ? `${start}` : `${start}-${previous}`);
  return runs.join(', ');
}

export function buildNoteVerseText(verses: VerseText[], selected: number[]): string {
  const selectedSet = new Set(selected);
  return verses
    .filter(verse => selectedSet.has(verse.verse))
    .map(verse => verse.text.trim().replace(/\s*\n\s*/g, ' '))
    .join(' ');
}
