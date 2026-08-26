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
