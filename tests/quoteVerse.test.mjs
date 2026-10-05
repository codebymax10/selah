import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteVerse, verseForQuoting } from '../lib/quoteVerse.ts';

test('verses are wrapped once, with their own quotation nested as single quotes', () => {
  // Psalm 46:10 NLT is one whole quotation: its own pair goes.
  assert.equal(quoteVerse('“Be still, and know that I am God!”'), '“Be still, and know that I am God!”');
  // Matthew 11:28 opens a quote that closes in a later verse.
  assert.equal(
    quoteVerse('Then Jesus said, “Come to me, all of you who are weary and carry heavy burdens, and I will give you rest.'),
    '“Then Jesus said, ‘Come to me, all of you who are weary and carry heavy burdens, and I will give you rest.”',
  );
  // A verse that only closes a quote.
  assert.equal(quoteVerse('I will never fail you. I will never abandon you.”'), '“I will never fail you. I will never abandon you.’”');
  // Two quotations inside one verse are both nested.
  assert.equal(quoteVerse('“Yes,” he said, “I am.”'), '“‘Yes,’ he said, ‘I am.’”');
  // Plain verses and apostrophes are untouched.
  assert.equal(quoteVerse('  God’s love never fails. '), '“God’s love never fails.”');
  // The widget wraps in Swift, so it gets the inner text.
  assert.equal(verseForQuoting('“Be still.”'), 'Be still.');
});
