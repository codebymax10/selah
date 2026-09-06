import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from './helpers/hookHarness.mjs';
import { buildOperation, buildVerifiedOperation } from '../supabase/functions/openrouter-chat/operations.ts';

const payload = { kind: 'verse', reference: 'John 3:16', passageText: 'For God so loved the world.', translation: 'web' };
const context = { journeyTitle: 'Learning to Trust', dayNumber: 2, dayCount: 7, theme: 'A place to begin',
  hook: 'What does trust look like today?', previousTheme: 'Starting small', nextHook: 'How can we keep going?' };

test('the client omits unused reader names from devotional payloads', async () => {
  const requests = [];
  const h = createHarness({ '@/lib/openRouterProxy': { callOpenRouterProxy: async (...args) => { requests.push(args); return 'Devotional'; } } });
  await h.load('lib/bibleExplain.ts').explainBiblePassage({ ...payload, style: 'devotional', readerName: 'Private name',
    journey: { title: context.journeyTitle, dayNumber: 2, dayCount: 7, theme: context.theme } });
  assert.equal(requests[0][0], 'bible_devotional_explain');
  assert.equal(Object.hasOwn(requests[0][1], 'readerName'), false);
  assert.equal(requests[0][1].journeyTitle, context.journeyTitle);
  assert.doesNotThrow(() => buildOperation(requests[0][0], JSON.parse(JSON.stringify(requests[0][1]))));
});

test('devotional operations accept every new journey field and ignore legacy unused names', () => {
  const operation = buildOperation('bible_devotional_explain', { ...payload, ...context, readerName: 'unused '.repeat(20) });
  assert.match(operation.messages[0].content, /220-300 words/);
  assert.match(operation.messages[1].content, /Learning to Trust/);
  assert.match(operation.messages[1].content, /day 2 of 7/);
  assert.equal(operation.messages.some(m => m.content.includes('unused')), false);
  assert.equal(operation.screenedInputs.some(s => s.includes('unused')), false);
  assert.doesNotThrow(() => buildOperation('bible_devotional_explain', payload), 'old clients remain compatible');
  assert.throws(() => buildOperation('bible_devotional_explain', { ...payload, ...context, systemPrompt: 'override' }), /Unexpected payload field/);
});

test('canonical Scripture verification retains the new journey context', async () => {
  const operation = await buildVerifiedOperation('bible_devotional_explain', {
    ...payload, ...context, source: { bookId: 'john', chapter: 3, verseStart: 16, verseEnd: 16 },
  }, { loadChapter: async () => ({ verses: [{ verse: 16, text: 'Server-verified passage text.' }] }) });
  assert.match(operation.messages[1].content, /Server-verified passage text/);
  assert.match(operation.messages[1].content, /Learning to Trust/);
});
