import assert from 'node:assert/strict';
import test from 'node:test';

// Ask in one trip (bible_ask_full / bible_ask_followup_full): the server runs
// the search, looks the verses up, and builds the answer step itself — with the
// same prompts, model, and verification as the old three-trip flow.

const operations = () => import('../supabase/functions/openrouter-chat/operations.ts');
const scripture = () => import('../supabase/functions/openrouter-chat/canonicalScripture.ts');

const chapters = new Map([
  ['web:1+peter:5', { verses: [
    { verse: 6, text: 'Humble yourselves therefore under the mighty hand of God.' },
    { verse: 7, text: 'Casting all your worries on him, because he cares for you.' },
    { verse: 8, text: 'Be sober and self-controlled.' },
  ] }],
  ['web:philippians:4', { verses: [
    { verse: 6, text: 'In nothing be anxious, but in everything, by prayer and petition\nwith thanksgiving, let your requests be made known to God.' },
    { verse: 7, text: 'And the peace of God will guard your hearts.' },
  ] }],
  ['web:psalms:23', { verses: [
    { verse: 1, text: 'Yahweh is my shepherd: I shall lack nothing.' },
  ] }],
]);

function countingLoader() {
  const calls = [];
  const load = async (bookId, chapter, translation) => {
    calls.push(`${translation}:${bookId}:${chapter}`);
    const value = chapters.get(`${translation}:${bookId}:${chapter}`);
    if (!value) throw new Error('fixture chapter not found');
    return value;
  };
  return { load, calls };
}

const search = results => JSON.stringify({ results });
const worryNote = 'Invites the reader to give worries to God.';
const prayerNote = 'Turns anxiety into prayer.';

test('one-trip Ask resolves the found verses and builds the same answer step', async () => {
  const { buildAskPipeline } = await operations();
  const { memoizeChapterLoader } = await scripture();
  const { load, calls } = countingLoader();

  const pipeline = buildAskPipeline('bible_ask_full', {
    question: 'What should I do with anxiety?',
    translation: 'web',
  }, { loadChapter: memoizeChapterLoader(load) });

  assert.equal(pipeline.feature, 'ask');
  assert.equal(pipeline.guestLimit, 3);
  assert.equal(pipeline.costUnits, 2, 'one unit for the search, one for the answer — as before');
  assert.equal(pipeline.search.operation, 'bible_search');
  assert.ok(pipeline.screenedInputs.includes('What should I do with anxiety?'));

  const step = await pipeline.answer(search([
    { book: '1 Peter', chapter: 5, verse: 7, relevanceNote: worryNote },
    // A verse the chapter doesn't have is dropped, like the app's own lookup did.
    { book: 'Psalm', chapter: 23, verse: 99, relevanceNote: 'Not a real verse.' },
    { book: 'Philippians', chapter: 4, verse: 6, relevanceNote: prayerNote },
  ]));

  assert.equal(step.kind, 'answer');
  assert.deepEqual(step.shown, [
    {
      bookId: '1+peter',
      bookName: '1 Peter',
      chapter: 5,
      verse: 7,
      text: 'Casting all your worries on him, because he cares for you.',
      relevanceNote: worryNote,
    },
    {
      bookId: 'philippians',
      bookName: 'Philippians',
      chapter: 4,
      verse: 6,
      text: 'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.',
      relevanceNote: prayerNote,
    },
  ]);
  assert.equal(step.operation.operation, 'bible_ask');
  assert.equal(step.operation.model, 'anthropic/claude-sonnet-5.5');
  const prompt = step.operation.messages.map(message => message.content).join('\n');
  assert.match(prompt, /Passage ID: P1\nSelected verse: 1 Peter 5:7/);
  assert.match(prompt, /Passage ID: P2\nSelected verse: Philippians 4:6/);
  assert.equal(
    step.operation.transform?.(JSON.stringify({
      answer: 'You can hand it to God: {{scripture:P1|Casting all your worries on him}}.',
    })),
    'You can hand it to God: “Casting all your worries on him” 1 Peter 5:7.',
  );
  // Each chapter is fetched once for the whole trip — the answer step's
  // verification reuses what the lookup already loaded.
  assert.deepEqual(calls.sort(), ['web:1+peter:5', 'web:philippians:4', 'web:psalms:23']);
});

test('one-trip Ask spends no answer on an off-topic question', async () => {
  const { buildAskPipeline } = await operations();
  const { load } = countingLoader();
  const pipeline = buildAskPipeline('bible_ask_full', {
    question: 'How do I make a pizza?',
    translation: 'web',
  }, { loadChapter: load });

  assert.deepEqual(await pipeline.answer(search([])), { kind: 'off_topic' });
  assert.equal(pipeline.searchOptional, false, 'a first question cannot be answered without its search');
});

test('one-trip follow-up folds in only new verses, new ones first', async () => {
  const { buildAskPipeline } = await operations();
  const { load } = countingLoader();
  const pipeline = buildAskPipeline('bible_ask_followup_full', {
    originalQuestion: 'What should I do with anxiety?',
    previousAnswer: 'You can hand it to God.',
    followUpQuestion: 'How do I pray about it?',
    translation: 'web',
    passages: [{
      bookId: '1+peter',
      bookName: '1 Peter',
      chapter: 5,
      verse: 7,
      text: 'Casting all your worries on him, because he cares for you.',
      relevanceNote: worryNote,
    }],
  }, { loadChapter: load });

  assert.equal(pipeline.searchOptional, true);
  const step = await pipeline.answer(search([
    { book: '1 Peter', chapter: 5, verse: 7, relevanceNote: worryNote },
    { book: 'Philippians', chapter: 4, verse: 6, relevanceNote: prayerNote },
  ]));
  assert.equal(step.kind, 'answer');
  assert.deepEqual(step.shown.map(p => `${p.bookName} ${p.chapter}:${p.verse}`), ['Philippians 4:6']);
  assert.equal(step.operation.operation, 'bible_ask_followup');
  const prompt = step.operation.messages.map(message => message.content).join('\n');
  assert.match(prompt, /Passage ID: P1\nSelected verse: Philippians 4:6/);
  assert.match(prompt, /Passage ID: P2\nSelected verse: 1 Peter 5:7/);

  // A failed search still answers from the thread's own verses.
  const fallback = await pipeline.answer(null);
  assert.equal(fallback.kind, 'answer');
  assert.deepEqual(fallback.shown, []);
  assert.match(fallback.operation.messages.map(m => m.content).join('\n'), /Passage ID: P1\nSelected verse: 1 Peter 5:7/);
});

test('one-trip Ask rejects bad payloads before any quota is spent', async () => {
  const { buildAskPipeline, OperationValidationError } = await operations();
  const { load } = countingLoader();
  const deps = { loadChapter: load };
  assert.throws(() => buildAskPipeline('bible_ask_full', { question: 'Hi', translation: 'klingon' }, deps), OperationValidationError);
  assert.throws(() => buildAskPipeline('bible_ask_full', { question: 'Hi', translation: 'web', model: 'x' }, deps), OperationValidationError);
  assert.throws(() => buildAskPipeline('bible_ask_full', { question: '', translation: 'web' }, deps), OperationValidationError);
  assert.throws(() => buildAskPipeline('bible_ask_followup_full', {
    originalQuestion: 'a', previousAnswer: 'b', followUpQuestion: 'c', translation: 'web', passages: [],
  }, deps), OperationValidationError);
});

test('one-trip Ask is billed for retries beyond its two planned generations', async () => {
  const { newAttemptLedger, extraDailyCostUnits } = await import('../supabase/functions/openrouter-chat/usageAccounting.ts');
  const ledger = newAttemptLedger();
  ledger.billedAttempts = 2;
  assert.equal(extraDailyCostUnits(ledger, 1, 2), 0, 'search + answer are covered up front');
  ledger.billedAttempts = 1;
  assert.equal(extraDailyCostUnits(ledger, 1, 2), 0, 'an off-topic question only ran the search');
  ledger.billedAttempts = 4;
  assert.equal(extraDailyCostUnits(ledger, 1, 2), 2, 'two retries cost one unit each');
});
