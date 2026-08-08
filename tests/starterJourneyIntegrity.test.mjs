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
