import assert from 'node:assert/strict';
import test from 'node:test';

import { endsSentence, groupVersesIntoParagraphs } from '../lib/readerParagraphs.ts';

const v = (verse, text) => ({ verse, text });
const nums = (groups) => groups.map(g => g.map(x => x.verse));

test('a short chapter is a single paragraph', () => {
  const verses = [v(1, 'A.'), v(2, 'B.')];
  assert.deepEqual(nums(groupVersesIntoParagraphs(verses)), [[1, 2]]);
});

test('breaks at the first sentence end after the minimum length', () => {
  const verses = [
    v(1, 'In the beginning God created,'),
    v(2, 'and the earth was formless.'),
    v(3, 'God said, "Let there be light,"'),
    v(4, 'and there was light.'),
    v(5, 'God saw the light.'),
  ];
  assert.deepEqual(nums(groupVersesIntoParagraphs(verses)), [[1, 2, 3, 4], [5]]);
});

test('never runs past the maximum even without a sentence end', () => {
  const verses = Array.from({ length: 11 }, (_, i) => v(i + 1, 'and then,'));
  assert.deepEqual(nums(groupVersesIntoParagraphs(verses)), [[1, 2, 3, 4, 5, 6, 7, 8], [9, 10, 11]]);
});

test('sentence end tolerates closing quotes and trailing whitespace', () => {
  assert.equal(endsSentence('he said.” '), true);
  assert.equal(endsSentence("it is finished!'"), true);
  assert.equal(endsSentence('and he went,'), false);
  assert.equal(endsSentence('the LORD'), false);
});

import { buildReaderBlocks } from '../lib/readerParagraphs.ts';

const shape = (blocks) => blocks.map(b =>
  b.kind === 'heading' ? `H:${b.level}:${b.text}` :
  b.kind === 'blank' ? 'blank' :
  `${b.kind}${b.indent ? '+' + b.indent : ''}${b.gapAfter === 'paragraph' ? '¶' : b.gapAfter === 'small' ? '·' : ''}:` + b.runs.map(r => `${r.showNumber ? '#' : ''}${r.verse}${r.isLast ? '$' : ''}`).join(','),
);

test('real blocks: headings, prose runs, poetry indent, stanza gap, number/last flags', () => {
  const blocks = [
    { type: 'heading', style: 's1', text: 'The Shepherd' },
    { type: 'heading', style: 'r', text: '(cf. John 10)' },
    { type: 'para', style: 'q1', runs: [{ verse: 1, text: 'The Lord is my shepherd,' }] },
    { type: 'para', style: 'q2', runs: [{ verse: 1, text: 'I lack nothing.' }] },
    { type: 'para', style: 'b', runs: [] },
    { type: 'para', style: 'q1', runs: [{ verse: 2, text: 'He makes me lie down' }, { verse: 3, text: 'he refreshes' }] },
    { type: 'para', style: 'p', runs: [{ verse: 4, text: 'Prose again.' }] },
  ];
  const verses = [1, 2, 3, 4].map(verse => ({ verse, text: 'x' }));
  assert.deepEqual(shape(buildReaderBlocks(verses, blocks)), [
    'H:section:The Shepherd',
    'H:ref:(cf. John 10)',
    'poetry:#1',
    'poetry+1:1$',
    'blank',
    'poetry¶:#2$,#3$',
    'prose¶:#4$',
  ]);
});

test('real blocks: a prose lead-in sits close to its poem; a blank before prose is dropped', () => {
  const blocks = [
    { type: 'para', style: 'p', runs: [{ verse: 23, text: '“At last!” the man exclaimed.' }] },
    { type: 'para', style: 'q1', runs: [{ verse: 23, text: '“This one is bone from my bone,' }] },
    { type: 'para', style: 'q2', runs: [{ verse: 23, text: 'and flesh from my flesh!' }] },
    { type: 'para', style: 'b', runs: [] },
    { type: 'para', style: 'p', runs: [{ verse: 24, text: 'This explains why a man leaves his father.' }] },
  ];
  const verses = [23, 24].map(verse => ({ verse, text: 'x' }));
  assert.deepEqual(shape(buildReaderBlocks(verses, blocks)), [
    'prose·:#23',
    'poetry:23',
    'poetry+1¶:23$',
    'prose¶:#24$',
  ]);
});

test('real blocks: a focused slice keeps only its runs and drops orphaned headings', () => {
  const blocks = [
    { type: 'heading', style: 's1', text: 'Before' },
    { type: 'para', style: 'p', runs: [{ verse: 1, text: 'a' }, { verse: 2, text: 'b' }] },
    { type: 'heading', style: 's1', text: 'Inside' },
    { type: 'para', style: 'p', runs: [{ verse: 3, text: 'c' }] },
    { type: 'heading', style: 's1', text: 'After' },
    { type: 'para', style: 'p', runs: [{ verse: 5, text: 'e' }] },
  ];
  const verses = [2, 3].map(verse => ({ verse, text: 'x' }));
  assert.deepEqual(shape(buildReaderBlocks(verses, blocks)), [
    'H:section:Before',
    'prose¶:#2$',
    'H:section:Inside',
    'prose¶:#3$',
  ]);
});

test('verse-only: internal line breaks become poetry lines, prose is grouped heuristically', () => {
  const verses = [
    { verse: 1, text: 'Yahweh is my shepherd:\nI shall lack nothing.' },
    { verse: 2, text: 'He makes me lie down.\nHe leads me.' },
    { verse: 3, text: 'Prose one.' },
    { verse: 4, text: 'Prose two,' },
    { verse: 5, text: 'prose three.' },
    { verse: 6, text: 'Prose four.' },
  ];
  assert.deepEqual(shape(buildReaderBlocks(verses, undefined)), [
    'poetry:#1',
    'poetry:1$',
    'poetry:#2',
    'poetry¶:2$',
    'prose¶:#3$,#4$,#5$',
    'prose¶:#6$',
  ]);
});

import { sliceReaderBlocks } from '../lib/readerParagraphs.ts';
const focusedNumbers = blocks => blocks.flatMap(b => b.runs?.map(r => r.verse) ?? []);
test('focused verse-only paragraphs exclude text on both sides of the range', () => {
  const full = buildReaderBlocks([1, 2, 3, 4, 5, 6].map(n => v(n, `Verse ${n}.`)));
  assert.deepEqual(focusedNumbers(sliceReaderBlocks(full, { start: 2, end: 2 })), [2]);
  assert.deepEqual(focusedNumbers(sliceReaderBlocks(full, { start: 2, end: 5 })), [2, 3, 4, 5]);
  assert.deepEqual(focusedNumbers(full), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(sliceReaderBlocks(full, null), []);
  assert.deepEqual(sliceReaderBlocks(full, { start: 9, end: 10 }), []);
});
test('focused real paragraphs retain only the relevant heading and parallel reference', () => {
  const raw = [
    { type: 'heading', style: 's1', text: 'Before' },
    { type: 'para', style: 'p', runs: [v(1, 'Before.')] },
    { type: 'heading', style: 's1', text: 'Relevant' },
    { type: 'heading', style: 'r', text: 'Parallel reference' },
    { type: 'para', style: 'p', runs: [2, 3, 4].map(n => v(n, `Verse ${n}.`)) },
    { type: 'heading', style: 's1', text: 'After' },
    { type: 'para', style: 'p', runs: [v(5, 'After.')] },
  ];
  const sliced = sliceReaderBlocks(buildReaderBlocks([1, 2, 3, 4, 5].map(n => v(n, 'x')), raw), { start: 3, end: 3 });
  assert.deepEqual(sliced.filter(b => b.kind === 'heading').map(b => [b.text, b.attached]), [['Relevant', false], ['Parallel reference', true]]);
  assert.deepEqual(focusedNumbers(sliced), [3]);
});
test('focused poetry keeps every run of its verse with number, note and indentation flags', () => {
  const raw = [
    { type: 'para', style: 'q1', runs: [v(1, 'Before'), v(2, 'First line')] },
    { type: 'para', style: 'q2', runs: [v(2, 'Last line')] },
    { type: 'para', style: 'q1', runs: [v(3, 'After')] },
  ];
  const sliced = sliceReaderBlocks(buildReaderBlocks([1, 2, 3].map(n => v(n, 'x')), raw), { start: 2, end: 2 });
  assert.deepEqual(focusedNumbers(sliced), [2, 2]);
  assert.equal(sliced[0].runs[0].showNumber, true);
  assert.equal(sliced[0].runs[0].isLast, false);
  assert.equal(sliced[1].runs[0].showNumber, false);
  assert.equal(sliced[1].runs[0].isLast, true);
  assert.equal(sliced[1].indent, 1);
});
