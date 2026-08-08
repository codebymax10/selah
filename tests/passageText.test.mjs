import assert from 'node:assert/strict';
import test from 'node:test';

import { passageVerseRange } from '../lib/passageRange.ts';
import { fetchChapter, getCachedPassageText } from '../lib/bibleApi.ts';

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

// Regression guard for the "verse changes after it appears" bug: tapping a feeling
// under a non-KJV translation painted the bundled KJV instantly, then swapped to the
// live translation once the network returned. The fix warms the chapter and reads it
// synchronously, so a prefetched passage resolves to the right translation on the
// first frame — getCachedPassageText is that synchronous read.

test('getCachedPassageText returns null before the chapter is cached', () => {
  assert.equal(getCachedPassageText('psalms', 23, 1, 1, 'web'), null);
});

test('getCachedPassageText returns the joined translation text once cached', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      translation_id: 'web',
      verses: [
        { book_name: 'Psalms', chapter: 23, verse: 1, text: 'Yahweh is my shepherd;\nI shall lack nothing.\n' },
      ],
    }),
  });
  await fetchChapter('psalms', 23, 'web');
  assert.equal(
    getCachedPassageText('psalms', 23, 1, 1, 'web'),
    'Yahweh is my shepherd; I shall lack nothing.',
  );
});

test('getCachedPassageText slices to just the requested verse', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      translation_id: 'web',
      verses: [
        { book_name: 'John', chapter: 11, verse: 34, text: 'and said, “Where have you laid him?”\n' },
        { book_name: 'John', chapter: 11, verse: 35, text: 'Jesus wept.\n' },
        { book_name: 'John', chapter: 11, verse: 36, text: 'The Jews therefore said, “See how he loved him!”\n' },
      ],
    }),
  });
  await fetchChapter('john', 11, 'web');
  assert.equal(getCachedPassageText('john', 11, 35, 35, 'web'), 'Jesus wept.');
});
