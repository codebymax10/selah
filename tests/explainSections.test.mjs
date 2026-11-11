import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from './helpers/hookHarness.mjs';
import {
  buildOperation,
  renderExplanationSections,
} from '../supabase/functions/openrouter-chat/operations.ts';

const payload = { kind: 'verse', reference: 'John 3:16', passageText: 'For God so loved the world.', translation: 'web' };
const reply = {
  context: 'Jesus is talking at night with Nicodemus, a respected religious teacher.',
  meaning: 'God’s love is aimed at the whole world, and he gave his Son so people could live.',
  worth: 'The word for only means one of a kind, not merely the only child.',
  life: 'Nobody is outside the reach of this love, including the person you find hardest to like.',
};

test('sectioned explain renders each labeled part', () => {
  const operation = buildOperation('bible_explain_sections', payload);
  assert.equal(operation.feature, 'explanation');
  assert.match(operation.messages[0].content, /"context":"\.\.\."/);
  assert.equal(
    operation.transform(JSON.stringify(reply), { finalAttempt: false }),
    `Context: ${reply.context}\n\nWhat it means: ${reply.meaning}\n\nWorth knowing: ${reply.worth}\n\nFor your life: ${reply.life}`,
  );
});

test('an empty, missing, or failing Worth knowing part is left out', () => {
  for (const worth of ['', undefined, 'Said "hello" here.']) {
    const rendered = renderExplanationSections(JSON.stringify({ ...reply, worth }), []);
    assert.equal(rendered, `Context: ${reply.context}\n\nWhat it means: ${reply.meaning}\n\nFor your life: ${reply.life}`);
  }
});

test('the app splits rendered explanations into cards and leaves older ones whole', () => {
  const { parseExplanationSections } = createHarness({
    '@/lib/openRouterProxy': { callOpenRouterProxy: async () => '' },
  }).load('lib/bibleExplain.ts');
  const full = renderExplanationSections(JSON.stringify(reply), []);
  assert.deepEqual(parseExplanationSections(full).map(s => s.label), ['Context', 'What it means', 'Worth knowing', 'For your life']);
  const short = renderExplanationSections(JSON.stringify({ ...reply, worth: '' }), []);
  assert.deepEqual(parseExplanationSections(short).map(s => s.label), ['Context', 'What it means', 'For your life']);
  assert.equal(parseExplanationSections('Paul is writing to the church.\n\nIt means grace is a gift.'), null);
  assert.equal(parseExplanationSections(`${full}\n\nExtra paragraph.`), null);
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
