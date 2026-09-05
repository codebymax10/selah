import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { referenceFreeInterpretation } from '../supabase/functions/openrouter-chat/scriptureIntegrity.ts';

test('starter explanations cannot present unverified text as Scripture', async () => {
  const source = await readFile(
    new URL('../constants/StarterJourneys.ts', import.meta.url),
    'utf8',
  );
  const explanations = [
    ...source.matchAll(/explanation:\s*`([^`]*)`/g),
  ].map(match => match[1]);

  assert.equal(explanations.length, 52, 'test must inspect every starter explanation');
  explanations.forEach((explanation, index) => {
    assert.equal(
      referenceFreeInterpretation(explanation, []),
      true,
      `starter explanation ${index + 1} contains quotation or reference-like text`,
    );
  });
});

// Every starter day carries a hook — the teaser shown the evening before the day
// is read (seal ceremony, home rest card, morning notification). It renders bare
// on all three surfaces, so it must stay short and free of quotes and references.
test('every starter day has a well-formed hook', async () => {
  const source = await readFile(
    new URL('../constants/StarterJourneys.ts', import.meta.url),
    'utf8',
  );
  const hooks = [
    ...source.matchAll(/hook:\s*'((?:[^'\\]|\\.)*)'/g),
  ].map(match => match[1].replace(/\\'/g, "'"));

  assert.equal(hooks.length, 52, 'test must inspect every starter hook');
  hooks.forEach((hook, index) => {
    assert.ok(hook.trim().length >= 10, `starter hook ${index + 1} is too short`);
    assert.ok(hook.length <= 90, `starter hook ${index + 1} is too long`);
    assert.equal(
      referenceFreeInterpretation(hook, []),
      true,
      `starter hook ${index + 1} contains quotation or reference-like text`,
    );
  });
});

// A starter day's "sit with it" line renders bare beneath the chapter, so like
// the hook it must stay short and free of quotes and references.
test('starter pause lines are well-formed where present', async () => {
  const source = await readFile(
    new URL('../constants/StarterJourneys.ts', import.meta.url),
    'utf8',
  );
  const pauses = [
    ...source.matchAll(/pause:\s*'((?:[^'\\]|\\.)*)'/g),
  ].map(match => match[1].replace(/\\'/g, "'"));

  assert.ok(pauses.length >= 7, 'Who Is Jesus carries a pause line on every day');
  pauses.forEach((pause, index) => {
    assert.ok(pause.trim().length >= 10, `starter pause ${index + 1} is too short`);
    assert.ok(pause.length <= 160, `starter pause ${index + 1} is too long`);
    assert.equal(
      referenceFreeInterpretation(pause, []),
      true,
      `starter pause ${index + 1} contains quotation or reference-like text`,
    );
  });
});

// Reading notes render bare beside their reference on the day's READ rows.
test('starter reading notes are well-formed where present', async () => {
  const source = await readFile(
    new URL('../constants/StarterJourneys.ts', import.meta.url),
    'utf8',
  );
  const notes = [...source.matchAll(/note:\s*'((?:[^'\\]|\\.)*)'/g)].map(match => match[1]);
  assert.ok(notes.length >= 7, 'Who Is Jesus carries an extra reading on every day');
  notes.forEach((note, index) => {
    assert.ok(note.length <= 90, `reading note ${index + 1} is too long`);
    assert.equal(referenceFreeInterpretation(note, []), true, `reading note ${index + 1} contains quotation or reference-like text`);
  });
});
