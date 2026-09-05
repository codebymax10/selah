import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { referenceFreeInterpretation } from '../supabase/functions/openrouter-chat/scriptureIntegrity.ts';

// Starter devotionals are hand-authored, so the AI hallucination guard
// (referenceFreeInterpretation: no quotation marks, no named references) does
// NOT apply — a human writer quoting the passage is the verified case that guard
// protects against models faking. What must hold is the shape: a few short
// paragraphs of plain teaching, long enough to teach and short enough to read
// in one sitting, and safe inside a template literal.
test('starter explanations are well-formed devotionals', async () => {
  const source = await readFile(
    new URL('../constants/StarterJourneys.ts', import.meta.url),
    'utf8',
  );
  const explanations = [
    ...source.matchAll(/explanation:\s*`([^`]*)`/g),
  ].map(match => match[1]);

  assert.equal(explanations.length, 52, 'test must inspect every starter explanation');
  explanations.forEach((explanation, index) => {
    const words = explanation.trim().split(/\s+/).length;
    assert.ok(words >= 150, `starter explanation ${index + 1} is too short (${words} words)`);
    assert.ok(words <= 400, `starter explanation ${index + 1} is too long (${words} words)`);
    const paragraphs = explanation.split('\n\n').filter(p => p.trim());
    assert.ok(paragraphs.length >= 3, `starter explanation ${index + 1} needs paragraphs`);
    assert.ok(!/\$\{/.test(explanation), `starter explanation ${index + 1} contains template syntax`);
    assert.ok(!/\n\n\n/.test(explanation), `starter explanation ${index + 1} has a double blank line`);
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

  assert.equal(pauses.length, 52, 'every devotional carries its own reflection question');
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
  assert.equal(notes.length, 7, 'each plan opens with a supporting reading');
  notes.forEach((note, index) => {
    assert.ok(note.length <= 90, `reading note ${index + 1} is too long`);
    assert.equal(referenceFreeInterpretation(note, []), true, `reading note ${index + 1} contains quotation or reference-like text`);
  });
});
