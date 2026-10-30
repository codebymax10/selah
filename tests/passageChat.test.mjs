import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOperation } from '../supabase/functions/openrouter-chat/operations.ts';

const payload = {
  reference: 'John 11:35',
  passageText: 'Jesus wept.',
  translation: 'web',
  messages: [{ role: 'user', content: 'Why did he cry?' }],
};

test('passage chat runs on Claude Haiku with reasoning off', () => {
  const operation = buildOperation('bible_passage_chat', payload);
  assert.equal(operation.model, 'anthropic/claude-haiku-5.5');
  assert.deepEqual(operation.reasoning, { enabled: false });
  assert.match(operation.messages[0].content, /"passageId":"P1"/);
});

test('passage chat accepts an older client\'s reader name but never passes it on', () => {
  const operation = buildOperation('bible_passage_chat', { ...payload, readerName: 'Sam' });
  assert.equal(operation.messages.some(m => m.content.includes('Sam')), false);
  assert.equal(operation.screenedInputs.includes('Sam'), false);
});

test('short quoted words in a chat reply are unquoted, scripture parts are untouched', async () => {
  const { unquoteShortSpans } = await import('../supabase/functions/openrouter-chat/operations.ts');
  const reply = JSON.stringify({ parts: [
    { type: 'text', text: 'Here "world" means everyone, and “eternal life” starts now. He said "I will never leave you or forsake you."' },
    { type: 'scripture', passageId: 'P1', quote: 'so loved the "world"' },
  ] });
  const parts = JSON.parse(unquoteShortSpans(reply)).parts;
  assert.equal(parts[0].text, 'Here world means everyone, and eternal life starts now. He said "I will never leave you or forsake you."');
  assert.equal(parts[1].quote, 'so loved the "world"');
  assert.equal(unquoteShortSpans('not json'), 'not json');
});

test('a chat reply that only quoted the word it explains now passes the checks', () => {
  const operation = buildOperation('bible_passage_chat', { ...payload, reference: 'John 3:16', passageText: '16. For God so loved the world, that he gave his one and only Son.' });
  const reply = JSON.stringify({ parts: [{ type: 'text', text: 'Here "world" means the whole human race, not just the good people.' }] });
  assert.equal(operation.transform(reply, { finalAttempt: true }), 'Here world means the whole human race, not just the good people.');
});

test('a chat reply may echo a short phrase of the passage but not copy most of it', () => {
  const operation = buildOperation('bible_passage_chat', { ...payload, reference: 'Romans 8:1', passageText: '1. So now there is no condemnation for those who belong to Christ Jesus.' });
  const echo = JSON.stringify({ parts: [{ type: 'text', text: 'Yes. The verdict is lifted for those who belong to Christ, however often you fall.' }] });
  assert.equal(operation.transform(echo, { finalAttempt: true }), 'Yes. The verdict is lifted for those who belong to Christ, however often you fall.');
  const copy = JSON.stringify({ parts: [{ type: 'text', text: 'It says there is no condemnation for those who belong to Christ Jesus.' }] });
  assert.equal(operation.transform(copy, { finalAttempt: true }), null);
});
