import assert from 'node:assert/strict';
import test from 'node:test';

async function loadOperations() {
  try {
    return await import('../supabase/functions/openrouter-chat/operations.ts');
  } catch {
    return {};
  }
}

function searchPolicy(operations) {
  return operations.buildOperation('bible_search', {
    query: 'Where should I start reading the Bible?',
  });
}

const result = (book, chapter, verse, relevanceNote) => ({
  book,
  chapter,
  verse,
  relevanceNote,
});

const FIVE_STARTING_POINTS = [
  result('John', 1, 1, 'This Gospel introduces the identity of Jesus plainly.'),
  result('Mark', 1, 1, 'A fast-paced and direct account of the life of Jesus.'),
  result('Psalms', 1, 1, 'A collection of prayers and songs for daily reading.'),
  result('Genesis', 1, 1, 'Establishes the foundational narrative of creation.'),
  result('Luke', 1, 1, 'An orderly account written for a new reader.'),
];

// The Ask tab's own first suggested question reliably tempts the model past four
// results. Rejecting the whole response for that burned all three attempts and
// showed the reader a verification error, so the surplus is trimmed instead.
test('an over-long result list is trimmed to four rather than rejected', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  const content = JSON.stringify({ results: FIVE_STARTING_POINTS });
  assert.equal(policy.validate(content), true);

  const kept = JSON.parse(policy.transform(content, { finalAttempt: false }));
  assert.equal(kept.results.length, 4);
  assert.deepEqual(
    kept.results.map((entry) => entry.book),
    ['John', 'Mark', 'Psalms', 'Genesis'],
  );
});

test('a surplus result past the fourth cannot smuggle in a bad reference', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  const content = JSON.stringify({
    results: [
      ...FIVE_STARTING_POINTS.slice(0, 4),
      result('Hezekiah', 3, 1, 'A fabricated book that must never reach a reader.'),
    ],
  });
  assert.equal(policy.validate(content), true);

  const kept = JSON.parse(policy.transform(content, { finalAttempt: false }));
  assert.equal(kept.results.length, 4);
  assert.ok(!kept.results.some((entry) => entry.book === 'Hezekiah'));
});

// Trimming the tail must not soften any per-result rule for the four that stay.
test('the kept results are still validated exactly as strictly as before', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  const invalid = [
    ['a fabricated book', result('Hezekiah', 3, 1, 'Not a book of the Bible.')],
    ['a chapter past the end of the book', result('Jude', 2, 1, 'Jude has one chapter.')],
    ['a non-positive verse', result('John', 1, 0, 'Verse numbering starts at one.')],
    ['a named reference in the note', result('John', 1, 1, 'Echoes Genesis 1:1 exactly.')],
    ['a quotation mark in the note', result('John', 1, 1, 'It says "the Word was God" here.')],
    ['an unexpected key', { ...result('John', 1, 1, 'Fine note.'), commentary: 'extra' }],
  ];

  for (const [label, bad] of invalid) {
    const content = JSON.stringify({ results: [bad] });
    assert.equal(policy.validate(content), false, `should reject ${label}`);
  }
});

test('an off-topic empty result set still passes through untouched', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  const content = JSON.stringify({ results: [] });
  assert.equal(policy.validate(content), true);
  assert.deepEqual(
    JSON.parse(policy.transform(content, { finalAttempt: false })),
    { results: [] },
  );
});

test('a fenced or malformed payload is normalized or rejected', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  const fenced = '```json\n' +
    JSON.stringify({ results: FIVE_STARTING_POINTS.slice(0, 2) }) +
    '\n```';
  assert.equal(policy.validate(fenced), true);
  assert.equal(
    JSON.parse(policy.transform(fenced, { finalAttempt: false })).results.length,
    2,
  );

  for (const malformed of ['not json at all', '{"results":"John 3:16"}', '[]']) {
    assert.equal(policy.validate(malformed), false);
  }
});

// The real cause of the Ask tab failure: the model answers "Where should I start
// reading the Bible?" almost entirely in book titles, and the strict rule read
// "the Gospel of John" as an invented book, failing all three attempts.
test('a relevance note may name a real book by its title', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  const content = JSON.stringify({
    results: [
      result('John', 1, 1, 'The Gospel of John offers a profound introduction to the identity of Jesus.'),
      result('Luke', 1, 1, 'The Gospel of Luke provides a clear and orderly historical account.'),
      result('Psalms', 1, 1, 'The book of Psalms gives language for prayer.'),
      result('James', 1, 1, 'The letter of James is intensely practical.'),
    ],
  });
  assert.equal(policy.validate(content), true);
});

test('an invented book title is still rejected in a relevance note', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  for (const note of [
    'The book of Hezekiah promises restoration.',
    'The Gospel of Thomas records this saying.',
    'The letter of Barnabas explains the practice.',
  ]) {
    assert.equal(
      policy.validate(JSON.stringify({ results: [result('John', 1, 1, note)] })),
      false,
      `should reject: ${note}`,
    );
  }
});

// Allowing a title must not reopen any other door.
test('titling a real book does not permit a reference, quote, or attribution', async () => {
  const operations = await loadOperations();
  if (!operations.buildOperation) return;
  const policy = searchPolicy(operations);

  for (const note of [
    'The Gospel of John 3:16 says God so loved the world.',
    'The Gospel of John chapter 3 explains this.',
    'The Gospel of John says "the Word was God" here.',
    'The book of Psalms says God is our refuge.',
    'Compare the Gospel of John with Genesis 1:1.',
  ]) {
    assert.equal(
      policy.validate(JSON.stringify({ results: [result('John', 1, 1, note)] })),
      false,
      `should reject: ${note}`,
    );
  }
});
