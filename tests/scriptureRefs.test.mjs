import assert from 'node:assert/strict';
import test from 'node:test';

async function loadParser() {
  try {
    return await import('../lib/scriptureRefs.ts');
  } catch {
    return {};
  }
}

const supportingPassages = [
  { bookId: '1+peter', bookName: '1 Peter', chapter: 5, verse: 7 },
  { bookId: 'john', bookName: 'John', chapter: 3, verse: 16 },
  { bookId: 'john', bookName: 'John', chapter: 3, verse: 17 },
];

test('only supporting Scripture references become tappable', async () => {
  const { parseScriptureRefs } = await loadParser();
  assert.equal(typeof parseScriptureRefs, 'function');

  const segments = parseScriptureRefs(
    'Bring this to 1 Peter 5:7, not Romans 8:28.',
    supportingPassages,
  );

  assert.deepEqual(
    segments.filter(segment => segment.type === 'ref').map(segment => segment.text),
    ['1 Peter 5:7'],
  );
  assert.equal(segments.map(segment => segment.text).join(''), 'Bring this to 1 Peter 5:7, not Romans 8:28.');
});

test('an impossible saved reference remains plain text', async () => {
  const { parseScriptureRefs } = await loadParser();
  assert.equal(typeof parseScriptureRefs, 'function');

  const segments = parseScriptureRefs('See 1 Peter 5:99.', supportingPassages);
  assert.equal(segments.some(segment => segment.type === 'ref'), false);
  assert.equal(segments.map(segment => segment.text).join(''), 'See 1 Peter 5:99.');
});

test('a range is tappable only when every verse is supported', async () => {
  const { parseScriptureRefs } = await loadParser();
  assert.equal(typeof parseScriptureRefs, 'function');

  assert.equal(
    parseScriptureRefs('Read John 3:16-17.', supportingPassages)
      .some(segment => segment.type === 'ref'),
    true,
  );
  assert.equal(
    parseScriptureRefs('Read John 3:16-18.', supportingPassages)
      .some(segment => segment.type === 'ref'),
    false,
  );
});
