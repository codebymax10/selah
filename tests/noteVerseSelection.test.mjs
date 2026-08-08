import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildNoteVerseText,
  formatNoteVerseSelection,
  noteVerseNumbers,
} from '../lib/noteVerseSelection.ts';

test('a noncontiguous note includes only the verses the user selected', () => {
  const note = {
    verse: 1,
    verseEnd: 3,
    verseNumbers: [1, 3],
  };
  const verses = [
    { verse: 1, text: 'Verse one.\n' },
    { verse: 2, text: 'Verse two.\n' },
    { verse: 3, text: 'Verse three.\n' },
  ];

  const selected = noteVerseNumbers(note);

  assert.deepEqual(selected, [1, 3]);
  assert.equal(formatNoteVerseSelection(selected), '1, 3');
  assert.equal(buildNoteVerseText(verses, selected), 'Verse one. Verse three.');
});

test('legacy notes without exact verse numbers still restore their saved range', () => {
  assert.deepEqual(noteVerseNumbers({ verse: 4, verseEnd: 6 }), [4, 5, 6]);
  assert.deepEqual(noteVerseNumbers({ verse: 4 }), [4]);
});
