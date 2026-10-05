import assert from 'node:assert/strict';
import test from 'node:test';

import { parseChapter, parseChapterContent } from '../supabase/functions/bible-chapter/parse.ts';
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

// NLT poetry, captured live (Genesis 1:26–27 with include-verse-numbers=true):
// verse 27's text nodes carry NO verseId. Its start is marked only by a
// "verse" milestone tag (whose items are the printed digits — not scripture),
// and continuation lines only by a paragraph-level vid ("GEN 1:27"). The old
// verseId-only parser dropped the whole verse.
const NLT_POETRY_PARAS = [
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'pm' },
    items: [
      { name: 'verse', type: 'tag', attrs: { number: '26', style: 'v', sid: 'GEN 1:26' }, items: [{ text: '26', type: 'text' }] },
      { text: 'Then God said, “Let us make human beings', type: 'text', attrs: { verseId: 'GEN.1.26', verseOrgIds: ['GEN.1.26'] } },
      { text: ' in our image, to be like us.”', type: 'text', attrs: { verseId: 'GEN.1.26', verseOrgIds: ['GEN.1.26'] } },
    ],
  },
  { name: 'para', type: 'tag', attrs: { style: 'b' }, items: [] },
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'qm1' },
    items: [
      { name: 'verse', type: 'tag', attrs: { number: '27', style: 'v', sid: 'GEN 1:27' }, items: [{ text: '27', type: 'text' }] },
      { text: 'So God created human beings', type: 'text' },
      { text: ' in his own image.', type: 'text' },
    ],
  },
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'qm2', vid: 'GEN 1:27' },
    items: [{ text: 'In the image of God he created them;', type: 'text' }],
  },
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'qm2', vid: 'GEN 1:27' },
    items: [{ text: 'male and female he created them.', type: 'text' }],
  },
  {
    name: 'para',
    type: 'tag',
    attrs: { style: 'pm' },
    items: [
      { name: 'verse', type: 'tag', attrs: { number: '28', style: 'v', sid: 'GEN 1:28' }, items: [{ text: '28', type: 'text' }] },
      { text: 'Then God blessed them.', type: 'text', attrs: { verseId: 'GEN.1.28', verseOrgIds: ['GEN.1.28'] } },
    ],
  },
];

test('NLT poetry: verse with no per-node verseId is kept, number digits excluded', () => {
  const verses = parseChapterContent(NLT_POETRY_PARAS, 'Genesis', 1);
  assert.deepEqual(verses, [
    { book_name: 'Genesis', chapter: 1, verse: 26, text: 'Then God said, “Let us make human beings in our image, to be like us.”' },
    { book_name: 'Genesis', chapter: 1, verse: 27, text: 'So God created human beings in his own image. In the image of God he created them; male and female he created them.' },
    { book_name: 'Genesis', chapter: 1, verse: 28, text: 'Then God blessed them.' },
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

// A bridged verse can be announced by a milestone number ("1-2"), an sid/vid
// ref ("GEN 1:1-2") or a verseId range — every path must agree on the FIRST
// number, or the chapter is cached (permanently, server-side) with a hole where
// verse 1 should be.
test('bridged verse ranges key to their first verse on every marker path', () => {
  const from = nodes => parseChapterContent(nodes, 'Genesis', 1)[0]?.verse;

  assert.equal(
    from([{ name: 'para', type: 'tag', items: [
      { name: 'verse', type: 'tag', attrs: { number: '1-2', style: 'v', sid: 'GEN 1:1-2' }, items: [{ text: '1-2', type: 'text' }] },
      { text: 'Bridged prose.', type: 'text' },
    ] }]),
    1,
  );
  assert.equal(
    from([{ name: 'para', type: 'tag', items: [
      { name: 'verse', type: 'tag', attrs: { sid: 'GEN 1:1-2', style: 'v' }, items: [] },
      { text: 'Bridged prose.', type: 'text' },
    ] }]),
    1,
  );
  assert.equal(
    from([{ name: 'para', type: 'tag', attrs: { style: 'qm2', vid: 'GEN 1:1-2' }, items: [
      { text: 'Bridged poetry.', type: 'text' },
    ] }]),
    1,
  );
  assert.equal(
    from([{ name: 'para', type: 'tag', items: [
      { text: 'Bridged prose.', type: 'text', attrs: { verseId: 'GEN.1.1-GEN.1.2' } },
    ] }]),
    1,
  );
});

test('garbage content yields no verses instead of throwing', () => {
  assert.deepEqual(parseChapterContent(null, 'Genesis', 1), []);
  assert.deepEqual(parseChapterContent('nonsense', 'Genesis', 1), []);
  assert.deepEqual(parseChapterContent([{ text: 'headline, no verseId', type: 'text' }], 'Genesis', 1), []);
});

// Blocks: the paragraph structure the reader's flowing layout renders.
test('blocks: prose paragraph carries one run per verse', () => {
  const { blocks } = parseChapter(PROSE_PARA, 'Genesis', 1);
  assert.deepEqual(blocks, [
    { type: 'para', style: 'm', runs: [
      { verse: 1, text: 'In the beginning God created the heavens and the earth.' },
      { verse: 2, text: 'The earth was formless and empty.' },
    ] },
  ]);
});

test('blocks: poetry keeps each line as its own block, verses split across lines', () => {
  const { blocks } = parseChapter(POETRY_PARAS, 'Psalms', 23);
  assert.deepEqual(blocks.slice(0, 3), [
    { type: 'para', style: 'q1', runs: [{ verse: 1, text: 'The Lord is my shepherd,' }] },
    { type: 'para', style: 'q2', runs: [{ verse: 1, text: 'I lack nothing.' }] },
    { type: 'para', style: 'q1', runs: [{ verse: 2, text: 'He makes me lie down in green pastures,' }] },
  ]);
});

test('blocks: stanza break kept, NLT poetry lines attributed to their verse', () => {
  const { blocks } = parseChapter(NLT_POETRY_PARAS, 'Genesis', 1);
  assert.deepEqual(blocks.map(b => b.type === 'para' ? [b.style, b.runs.map(r => r.verse)] : [b.style]), [
    ['pm', [26]], ['b', []], ['qm1', [27]], ['qm2', [27]], ['qm2', [27]], ['pm', [28]],
  ]);
});

test('blocks: section headings become heading blocks and never leak into verse text', () => {
  const content = [
    { name: 'para', type: 'tag', attrs: { style: 's1' }, items: [{ text: 'The Word Became Flesh', type: 'text' }] },
    { name: 'para', type: 'tag', attrs: { style: 'r' }, items: [{ text: '(Matthew 3:1-12)', type: 'text' }] },
    { name: 'para', type: 'tag', attrs: { style: 'p' }, items: [
      { name: 'verse', type: 'tag', attrs: { number: '1', style: 'v', sid: 'JHN 1:1' }, items: [{ text: '1', type: 'text' }] },
      { text: 'In the beginning was the Word.', type: 'text', attrs: { verseId: 'JHN.1.1' } },
    ] },
    { name: 'para', type: 'tag', attrs: { style: 's1' }, items: [{ text: 'Mid-verse heading', type: 'text' }] },
    { name: 'para', type: 'tag', attrs: { style: 'p' }, items: [
      { text: 'Continuation of verse one.', type: 'text' },
    ] },
  ];
  const { verses, blocks } = parseChapter(content, 'John', 1);
  assert.deepEqual(verses, [
    { book_name: 'John', chapter: 1, verse: 1, text: 'In the beginning was the Word. Continuation of verse one.' },
  ]);
  assert.deepEqual(blocks, [
    { type: 'heading', style: 's1', text: 'The Word Became Flesh' },
    { type: 'heading', style: 'r', text: '(Matthew 3:1-12)' },
    { type: 'para', style: 'p', runs: [{ verse: 1, text: 'In the beginning was the Word.' }] },
    { type: 'heading', style: 's1', text: 'Mid-verse heading' },
    { type: 'para', style: 'p', runs: [{ verse: 1, text: 'Continuation of verse one.' }] },
  ]);
});

test('blocks: an unnumbered psalm superscription survives as a heading block', () => {
  const content = [
    { name: 'para', type: 'tag', attrs: { style: 'd' }, items: [{ text: 'A psalm of David.', type: 'text' }] },
    { name: 'para', type: 'tag', attrs: { style: 'q1' }, items: [
      { name: 'verse', type: 'tag', attrs: { number: '1', style: 'v', sid: 'PSA 23:1' }, items: [{ text: '1', type: 'text' }] },
      { text: 'The Lord is my shepherd;', type: 'text' },
    ] },
  ];
  const { verses, blocks } = parseChapter(content, 'Psalms', 23);
  assert.deepEqual(verses, [{ book_name: 'Psalms', chapter: 23, verse: 1, text: 'The Lord is my shepherd;' }]);
  assert.deepEqual(blocks, [
    { type: 'heading', style: 'd', text: 'A psalm of David.' },
    { type: 'para', style: 'q1', runs: [{ verse: 1, text: 'The Lord is my shepherd;' }] },
  ]);
});

test('KJV pilcrows are stripped from verse text and runs', () => {
  const content = [
    { name: 'para', type: 'tag', attrs: { style: 'p' }, items: [
      { name: 'verse', type: 'tag', attrs: { number: '6', style: 'v', sid: 'GEN 1:6' }, items: [{ text: '6', type: 'text' }] },
      { text: '¶ And God said, Let there be a firmament', type: 'text', attrs: { verseId: 'GEN.1.6' } },
    ] },
  ];
  const { verses, blocks } = parseChapter(content, 'Genesis', 1);
  assert.equal(verses[0].text, 'And God said, Let there be a firmament');
  assert.equal(blocks[0].type === 'para' && blocks[0].runs[0].text, 'And God said, Let there be a firmament');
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
  assert.ok(API_BIBLE_IDS.kjv);
});

// Live NLT Numbers 2 shape (trimmed): a table after the intro paragraph, a
// header row of th cells, rows whose verse milestone sits inside the first
// cell, then a later paragraph and a second table.
const cell = (style, verseId, text, milestone) => ({
  name: 'cell', type: 'tag', attrs: { style, align: 'start' },
  items: [
    ...(milestone ? [{ name: 'verse', type: 'tag', attrs: { number: milestone, style: 'v', sid: `NUM 2:${milestone}` }, items: [{ text: milestone, type: 'text' }] }] : []),
    { text, type: 'text', attrs: { verseId } },
  ],
});
const row = cells => ({ name: 'row', type: 'tag', attrs: { style: 'tr' }, items: cells });
const TABLE_CHAPTER = [
  { name: 'para', type: 'tag', attrs: { style: 'p' }, items: [
    { name: 'verse', type: 'tag', attrs: { number: '3-4', style: 'v', sid: 'NUM 2:3-4' }, items: [{ text: '3-4', type: 'text' }] },
    { text: 'These are the names of the tribes:', type: 'text', attrs: { verseId: 'NUM.2.3-NUM.2.4' } },
  ] },
  { name: 'table', type: 'tag', items: [
    row([cell('th1', 'NUM.2.5-NUM.2.6', 'Tribe '), cell('th2', 'NUM.2.5-NUM.2.6', 'Leader '), cell('th3', 'NUM.2.5-NUM.2.6', 'Number')]),
    row([cell('tc1', 'NUM.2.5-NUM.2.6', 'Judah '), cell('tc2', 'NUM.2.5-NUM.2.6', 'Nahshon son of Amminadab '), cell('tc3', 'NUM.2.5-NUM.2.6', '74,600')]),
    row([cell('tc1', 'NUM.2.5-NUM.2.6', 'Issachar ', '5-6'), cell('tc2', 'NUM.2.5-NUM.2.6', 'Nethanel son of Zuar '), cell('tc3', 'NUM.2.5-NUM.2.6', '54,400')]),
  ] },
  { name: 'para', type: 'tag', attrs: { style: 'm' }, items: [
    { name: 'verse', type: 'tag', attrs: { number: '9', style: 'v', sid: 'NUM 2:9' }, items: [{ text: '9', type: 'text' }] },
    { text: 'So the total is 186,400.', type: 'text', attrs: { verseId: 'NUM.2.9' } },
  ] },
  { name: 'table', type: 'tag', items: [
    row([cell('tc1', 'NUM.2.12-NUM.2.13', 'Simeon ', '12-13'), cell('tc2', 'NUM.2.12-NUM.2.13', 'Shelumiel '), cell('tc3', 'NUM.2.12-NUM.2.13', '59,300')]),
  ] },
];

test('table rows become their own blocks, in document order, cells kept apart', () => {
  const { verses, blocks } = parseChapter(TABLE_CHAPTER, 'Numbers', 2);
  assert.deepEqual(verses.map(v => [v.verse, v.text]), [
    // Print NLT: the Judah row belongs to 3-4, though api.bible tags it 5-6.
    [3, 'These are the names of the tribes: Judah — Nahshon son of Amminadab — 74,600'],
    [5, 'Issachar — Nethanel son of Zuar — 54,400'],
    [9, 'So the total is 186,400.'],
    [12, 'Simeon — Shelumiel — 59,300'],
  ]);
  assert.deepEqual(blocks, [
    { type: 'para', style: 'p', runs: [{ verse: 3, text: 'These are the names of the tribes:' }] },
    { type: 'heading', style: 'th', text: 'Tribe — Leader — Number' },
    { type: 'para', style: 'tr', runs: [{ verse: 3, text: 'Judah — Nahshon son of Amminadab — 74,600' }] },
    { type: 'para', style: 'tr', runs: [{ verse: 5, text: 'Issachar — Nethanel son of Zuar — 54,400' }] },
    { type: 'para', style: 'm', runs: [{ verse: 9, text: 'So the total is 186,400.' }] },
    { type: 'para', style: 'tr', runs: [{ verse: 12, text: 'Simeon — Shelumiel — 59,300' }] },
  ]);
});

// Live NLT Numbers 1 shape (trimmed): verse 5 introduces the table and owns its
// first row (Reuben), but api.bible tags that row NUM.1.6; Simeon's row carries
// the verse-6 milestone. Print (and every other translation) has Reuben in 5.
test('a table row before the first milestone stays with the verse the table continues', () => {
  const chapter = [
    { name: 'para', type: 'tag', attrs: { style: 'p' }, items: [
      { name: 'verse', type: 'tag', attrs: { number: '5', style: 'v', sid: 'NUM 1:5' }, items: [{ text: '5', type: 'text' }] },
      { text: '“These are the tribes and the names of the leaders who will assist you:', type: 'text', attrs: { verseId: 'NUM.1.5' } },
    ] },
    { name: 'table', type: 'tag', items: [
      row([cell('th1', 'NUM.1.6', 'Tribe '), cell('th2', 'NUM.1.6', 'Leader')]),
      row([cell('tc1', 'NUM.1.6', 'Reuben '), cell('tc2', 'NUM.1.6', 'Elizur son of Shedeur')]),
      row([cell('tc1', 'NUM.1.6', 'Simeon ', '6'), cell('tc2', 'NUM.1.6', 'Shelumiel son of Zurishaddai')]),
      row([cell('tc1', 'NUM.1.7', 'Judah ', '7'), cell('tc2', 'NUM.1.7', 'Nahshon son of Amminadab')]),
    ] },
  ];
  const { verses, blocks } = parseChapter(chapter, 'Numbers', 1);
  assert.deepEqual(verses.map(v => [v.verse, v.text]), [
    [5, '“These are the tribes and the names of the leaders who will assist you: Reuben — Elizur son of Shedeur'],
    [6, 'Simeon — Shelumiel son of Zurishaddai'],
    [7, 'Judah — Nahshon son of Amminadab'],
  ]);
  assert.deepEqual(blocks.filter(b => b.style === 'tr').map(b => b.runs.map(r => [r.verse, r.text])), [
    [[5, 'Reuben — Elizur son of Shedeur']],
    [[6, 'Simeon — Shelumiel son of Zurishaddai']],
    [[7, 'Judah — Nahshon son of Amminadab']],
  ]);
});
