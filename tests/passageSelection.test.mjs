import assert from 'node:assert/strict';
import test from 'node:test';

import { selectAvailablePassageVerses, selectPassageVerses } from '../lib/selectPassageVerses.ts';

const verses = [
  { verse: 1, text: 'First verse.' },
  { verse: 2, text: 'Second verse.' },
  { verse: 4, text: 'Fourth verse.' },
];

test('selects an exact single verse', () => {
  assert.deepEqual(selectPassageVerses(verses, 2, 2), [verses[1]]);
});

test('selects from a valid start through the end when no end is supplied', () => {
  assert.deepEqual(selectPassageVerses(verses, 2), [verses[1], verses[2]]);
});

test('allows internal verse-number gaps from a valid API response', () => {
  assert.deepEqual(selectPassageVerses(verses, 2, 4), [verses[1], verses[2]]);
});

test('rejects a missing start verse instead of substituting another verse', () => {
  assert.equal(selectPassageVerses(verses, 3, 4), null);
  assert.equal(selectPassageVerses(verses, 50), null);
});

test('rejects reversed and malformed ranges', () => {
  assert.equal(selectPassageVerses(verses, 4, 2), null);
  assert.equal(selectPassageVerses(verses, 0, 2), null);
  assert.equal(selectPassageVerses(verses, 1.5, 2), null);
});

test('rejects a missing end verse instead of returning a partial range', () => {
  assert.equal(selectPassageVerses(verses, 1, 3), null);
  assert.equal(selectPassageVerses(verses, 1, 50), null);
});

test('a translation missing an endpoint still shows the verses of the range it has', () => {
  // Verse 3 does not exist in this translation (e.g. NIV omits Matthew 17:21).
  assert.deepEqual(selectAvailablePassageVerses(verses, 3, 4), [verses[2]]);
  assert.deepEqual(selectAvailablePassageVerses(verses, 1, 3), [verses[0], verses[1]]);
  // The exact selection is preferred when it exists.
  assert.deepEqual(selectAvailablePassageVerses(verses, 2, 4), [verses[1], verses[2]]);
  // Nothing of the range exists → still fail closed.
  assert.equal(selectAvailablePassageVerses(verses, 3, 3), null);
  assert.equal(selectAvailablePassageVerses(verses, 9), null);
  assert.equal(selectAvailablePassageVerses(verses, 4, 2), null);
});
