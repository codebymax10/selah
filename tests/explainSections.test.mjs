import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOperation,
  renderExplanationSections,
} from '../supabase/functions/openrouter-chat/operations.ts';

const payload = { kind: 'verse', reference: 'John 3:16', passageText: 'For God so loved the world.', translation: 'web' };
const reply = {
  context: 'Jesus is talking at night with Nicodemus, a respected religious teacher.',
  meaning: 'God’s love is aimed at the whole world, and he gave his Son so people could live.',
  life: 'When you feel left out, you can remember that this love was never meant for a select few.',
};

test('sectioned explain renders three labeled parts', () => {
  const operation = buildOperation('bible_explain_sections', payload);
  assert.equal(operation.feature, 'explanation');
  assert.match(operation.messages[0].content, /"context":"\.\.\."/);
  assert.equal(
    operation.transform(JSON.stringify(reply), { finalAttempt: false }),
    `Context: ${reply.context}\n\nWhat it means: ${reply.meaning}\n\nFor your life: ${reply.life}`,
  );
});

test('sectioned explain rejects a missing part or a quoted part', () => {
  assert.equal(renderExplanationSections(JSON.stringify({ ...reply, life: '' }), []), null);
  assert.equal(renderExplanationSections(JSON.stringify({ ...reply, meaning: 'He said "I am the way."' }), []), null);
  assert.equal(renderExplanationSections('not json', []), null);
});

test('sectioned explain accepts fenced JSON and flattens line breaks', () => {
  const fenced = '```json\n' + JSON.stringify({ ...reply, meaning: 'First line.\nSecond line.' }) + '\n```';
  assert.match(renderExplanationSections(fenced, []), /What it means: First line\. Second line\./);
});

test('sectioned explain refuses fields it does not use', () => {
  assert.throws(() => buildOperation('bible_explain_sections', { ...payload, readerName: 'Sam' }), /Unexpected payload field/);
  assert.doesNotThrow(() => buildOperation('bible_explain_sections', { ...payload, kind: 'chapter' }));
});
