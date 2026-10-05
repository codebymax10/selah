import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness } from './helpers/hookHarness.mjs';

const numbers1 = (verse5, verse6) => JSON.stringify({
  translation_id: 'nlt',
  verses: [
    { book_name: 'Numbers', chapter: 1, verse: 5, text: verse5 },
    { book_name: 'Numbers', chapter: 1, verse: 6, text: verse6 },
  ],
  blocks: [],
});

test('a saved NLT Numbers 1 with the old table numbering is re-fetched; a corrected one is kept', async () => {
  const stale = createHarness();
  stale.disk.set('bible_chapter_v3:numbers:1:nlt', numbers1(
    '“These are the tribes and the names of the leaders who will assist you:',
    'Reuben — Elizur son of Shedeur; Simeon — Shelumiel son of Zurishaddai',
  ));
  assert.equal(await stale.load('lib/bibleApi.ts').warmChapterFromDisk('numbers', 1, 'nlt'), false);

  const fresh = createHarness();
  fresh.disk.set('bible_chapter_v3:numbers:1:nlt', numbers1(
    '“These are the tribes and the names of the leaders who will assist you: Reuben — Elizur son of Shedeur',
    'Simeon — Shelumiel son of Zurishaddai',
  ));
  assert.equal(await fresh.load('lib/bibleApi.ts').warmChapterFromDisk('numbers', 1, 'nlt'), true);

  // Every other chapter is untouched.
  const other = createHarness();
  other.disk.set('bible_chapter_v3:numbers:3:nlt', numbers1('Anything', 'Else'));
  assert.equal(await other.load('lib/bibleApi.ts').warmChapterFromDisk('numbers', 3, 'nlt'), true);
});
