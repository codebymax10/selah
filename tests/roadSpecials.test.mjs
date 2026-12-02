import assert from 'node:assert/strict';
import test from 'node:test';

import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { READING_PATH } = await import('../constants/bookJourneys/path.ts');
const { DETOURS, QUIZZES } = await import('../constants/bookJourneys/specials.ts');

const words = text => text.trim().split(/\s+/).filter(Boolean).length;
const NO_QUOTES_OR_REFS = /["“”]|\d+:\d+/;
const stops = READING_PATH.flatMap(s => s.specials.map(sp => ({ ...sp, key: `${s.key}:${sp.afterChapter}:${sp.kind}` })));

test('every detour and quiz written so far fills a real stop on the road, in shape', () => {
  for (const [key, d] of Object.entries(DETOURS)) {
    const stop = stops.find(s => s.key === key && s.kind === 'detour');
    assert.ok(stop, `${key} is not a detour on the road`);
    assert.equal(d.key, key);
    assert.equal(d.title, stop.title, `${key} title`);
    assert.ok(d.hook.length >= 10 && d.hook.length <= 90 && !NO_QUOTES_OR_REFS.test(d.hook), `${key} hook`);
    assert.ok(d.passages.length >= 1, `${key} passages`);
    assert.ok(words(d.intro) >= 30 && words(d.intro) <= 100, `${key} intro is ${words(d.intro)} words`);
    assert.ok(words(d.explanation) >= 90 && words(d.explanation) <= 170, `${key} wrap-up is ${words(d.explanation)} words`);
    assert.ok(d.marks.length >= 2 && d.marks.length <= 4, `${key} has ${d.marks.length} marks`);
    for (const m of d.marks) {
      assert.ok(d.passages.some(p => p.chapter === m.chapter && m.verse >= p.verseStart && (p.verseEnd == null || m.verse <= p.verseEnd)), `${key} mark ${m.chapter}:${m.verse} is outside the reading`);
      assert.ok(m.note.length >= 4 && m.note.length <= 120 && !NO_QUOTES_OR_REFS.test(m.note), `${key} mark note on ${m.chapter}:${m.verse}`);
      assert.ok(m.phrase.split('|').every(alt => alt.trim().length >= 2), `${key} mark phrase`);
    }
  }
  for (const [key, q] of Object.entries(QUIZZES)) {
    const stop = stops.find(s => s.key === key && s.kind === 'quiz');
    assert.ok(stop, `${key} is not a quiz on the road`);
    assert.equal(q.key, key);
    assert.equal(q.title, stop.title, `${key} title`);
    assert.ok(words(q.intro) <= 40, `${key} intro`);
    assert.ok(q.cards.length >= 4 && q.cards.length <= 5, `${key} has ${q.cards.length} cards`);
    for (const c of q.cards) {
      assert.ok(c.options.length >= 2 && c.options.length <= 5, `${key} card options`);
      assert.ok(c.answer >= 0 && c.answer < c.options.length, `${key} card answer`);
      assert.ok(c.reveal.length <= 120, `${key} reveal: ${c.reveal}`);
      assert.ok(c.ref.chapter >= 1 && c.ref.verse >= 1, `${key} ref`);
    }
    assert.ok(q.twist.prompt && q.twist.reveal.length <= 120, `${key} twist`);
  }
});

test('the whole road is written: every chapter, every detour, every quiz', async () => {
  const { STARTER_JOURNEYS, buildJourneyFromStarter, suggestNextJourney } = await import('../constants/StarterJourneys.ts');
  for (const section of READING_PATH) {
    const starter = STARTER_JOURNEYS.find(s => s.key === section.starterKey);
    assert.ok(starter, `${section.key} has its book journey`);
    assert.equal(new Set(starter.days.map(d => d.chapter)).size, section.lastChapter - section.firstChapter + 1, `${section.key} has a day for every chapter`);
  }
  for (const stop of stops) {
    assert.ok(stop.kind === 'detour' ? DETOURS[stop.key] : QUIZZES[stop.key], `${stop.key} is written`);
  }
  // Finishing a book hands the reader to the next book on the road.
  const done = key => ({ ...buildJourneyFromStarter(key, 'nlt', null), completedAt: 1 });
  assert.equal(suggestNextJourney(done('book-mark'), []).starter.key, 'book-acts');
  assert.equal(suggestNextJourney(done('book-acts'), []).starter.key, 'book-philippians');
});
