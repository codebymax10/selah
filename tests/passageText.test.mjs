import assert from 'node:assert/strict';
import test from 'node:test';

import { passageVerseRange } from '../lib/passageRange.ts';

// Regression guard for the Home "bring it to scripture" bug: tapping a feeling
// whose lead passage is a SINGLE verse (e.g. "Anxious" → Deuteronomy 31:8, which
// carries no verseEnd) spilled the whole chapter into the one-verse card, because
// the range handed to fetchPassageVerses left the end open (verseEnd === undefined
// means "to the end of the chapter" there). A single verse must resolve its end to
// its own start.

test('single verse (no verseEnd) requests only that verse', () => {
  assert.deepEqual(passageVerseRange({ bookId: 'deuteronomy', chapter: 31, verse: 8 }), {
    start: 8,
    end: 8,
  });
});

test('a single verse at verse 1 stays one verse, not the whole chapter', () => {
  // Romans 8:1 / Psalms 62:1 exist in the feeling map as single verses — they must
  // not be mistaken for a whole-chapter read.
  assert.deepEqual(passageVerseRange({ bookId: 'romans', chapter: 8, verse: 1 }), {
    start: 1,
    end: 1,
  });
});

test('an explicit range is preserved', () => {
  assert.deepEqual(passageVerseRange({ bookId: 'philippians', chapter: 4, verse: 6, verseEnd: 7 }), {
    start: 6,
    end: 7,
  });
});
