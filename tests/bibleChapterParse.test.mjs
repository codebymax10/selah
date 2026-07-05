import assert from 'node:assert/strict';
import test from 'node:test';

import { parseChapterContent } from '../supabase/functions/bible-chapter/parse.ts';
import { API_BIBLE_IDS, BOOKS } from '../supabase/functions/bible-chapter/books.ts';

// Fixtures mirror real api.bible responses captured live during design
// (NLT Genesis 1 with include-verse-numbers=true, NIV Psalm 23 poetry).

// Prose: one paragraph, verse-number tags interleaved with scripture text.
// The number nodes live inside "verse" tags and carry NO verseId — the parser
// must exclude them without any special-casing.
const PROSE_PARA = [
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'm' },
    items: [
      {
        name: 'verse',
        type: 'tag',
        attrs: { number: '1', style: 'v', sid: 'GEN 1:1' },
        items: [{ text: '1', type: 'text' }],
      },
      {
        text: 'In the beginning God created the heavens and the earth.',
        type: 'text',
        attrs: { verseId: 'GEN.1.1', verseOrgIds: ['GEN.1.1'] },
      },
      { text: ' ', type: 'text', attrs: { verseId: 'GEN.1.1', verseOrgIds: ['GEN.1.1'] } },
      {
        name: 'verse',
        type: 'tag',
        attrs: { number: '2', style: 'v', sid: 'GEN 1:2' },
        items: [{ text: '2', type: 'text' }],
      },
      {
        text: 'The earth was formless and empty.',
        type: 'text',
        attrs: { verseId: 'GEN.1.2', verseOrgIds: ['GEN.1.2'] },
      },
    ],
  },
];

test('prose: verses split by verseId, number nodes excluded', () => {
  const verses = parseChapterContent(PROSE_PARA, 'Genesis', 1);
  assert.deepEqual(verses, [
    { book_name: 'Genesis', chapter: 1, verse: 1, text: 'In the beginning God created the heavens and the earth.' },
    { book_name: 'Genesis', chapter: 1, verse: 2, text: 'The earth was formless and empty.' },
  ]);
});

// Poetry: one verse's text fragments span multiple paragraph tags (q1/q2
// lines). Fragments must join into one verse with single spaces.
const POETRY_PARAS = [
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'q1' },
    items: [
      { text: 'The Lord is my shepherd,', type: 'text', attrs: { verseId: 'PSA.23.1' } },
    ],
  },
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'q2' },
    items: [
      { text: 'I lack nothing.', type: 'text', attrs: { verseId: 'PSA.23.1' } },
    ],
  },
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'q1' },
    items: [
      { text: 'He makes me lie down in green pastures,', type: 'text', attrs: { verseId: 'PSA.23.2' } },
    ],
  },
];

test('poetry: fragments across paragraphs join into one verse', () => {
  const verses = parseChapterContent(POETRY_PARAS, 'Psalms', 23);
  assert.deepEqual(verses, [
    { book_name: 'Psalms', chapter: 23, verse: 1, text: 'The Lord is my shepherd, I lack nothing.' },
    { book_name: 'Psalms', chapter: 23, verse: 2, text: 'He makes me lie down in green pastures,' },
  ]);
});

test('merged verse range lands on its first verse number', () => {
  const verses = parseChapterContent(
    [{ name: 'para', type: 'tag', items: [
      { text: 'Merged verse text.', type: 'text', attrs: { verseId: 'ROM.3.25-ROM.3.26' } },
    ] }],
    'Romans',
    3,
  );
  assert.deepEqual(verses, [
    { book_name: 'Romans', chapter: 3, verse: 25, text: 'Merged verse text.' },
  ]);
});

test('garbage content yields no verses instead of throwing', () => {
  assert.deepEqual(parseChapterContent(null, 'Genesis', 1), []);
  assert.deepEqual(parseChapterContent('nonsense', 'Genesis', 1), []);
  assert.deepEqual(parseChapterContent([{ text: 'headline, no verseId', type: 'text' }], 'Genesis', 1), []);
});

// The whole canon must be addressable: every app bookId maps to an OSIS code,
// and both licensed translations have a bible id.
test('book map covers all 66 books; bible ids present', () => {
  assert.equal(Object.keys(BOOKS).length, 66);
  for (const [id, entry] of Object.entries(BOOKS)) {
    assert.ok(/^[1-3A-Z]{3}$/.test(entry.osis), `${id} osis ${entry.osis}`);
    assert.ok(entry.chapters >= 1, id);
    assert.ok(entry.name.length > 0, id);
  }
  assert.ok(API_BIBLE_IDS.niv);
  assert.ok(API_BIBLE_IDS.nlt);
});
