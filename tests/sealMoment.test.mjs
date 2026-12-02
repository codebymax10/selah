import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/aliasHooks.mjs';
const { sealMoment, quizAfterDay } = await import('../lib/journey/sealMoment.ts');

const mark = (doneCount, total = 16) => ({
  starterKey: 'book-mark',
  days: Array.from({ length: total }, (_, i) => ({ index: i, chapter: i + 1, completed: i < doneCount })),
});
const base = { graduates: false, streakFrom: 0, streakTo: 1 };

test('near goals: day 3 (no longer a rate-app peak), the end of a part, a full week, streak landmarks', () => {
  assert.deepEqual(sealMoment({ ...base, journey: mark(2), dayIndex: 2 }), { milestone: 'Three days in', peak: false });
  assert.deepEqual(sealMoment({ ...base, journey: mark(3), dayIndex: 3 }), { milestone: 'Part done · Who Is This Man?', peak: true });
  assert.deepEqual(sealMoment({ ...base, journey: mark(6), dayIndex: 6 }), { milestone: 'One week in', peak: true });
  assert.deepEqual(sealMoment({ ...base, journey: mark(10), dayIndex: 10, streakFrom: 6, streakTo: 7 }), { milestone: '7 days in a row', peak: true });
  assert.deepEqual(sealMoment({ ...base, journey: mark(4), dayIndex: 4 }), { milestone: null, peak: false });
  assert.deepEqual(sealMoment({ ...base, journey: mark(15), dayIndex: 15, graduates: true }), { milestone: null, peak: true });
});

test('the quiz after a chapter is played straight after its seal, once', () => {
  assert.equal(quizAfterDay(mark(0), 0, {}), 'mark:1:quiz');
  assert.equal(quizAfterDay(mark(0), 0, { 'mark:1:quiz': 1 }), null);
  assert.equal(quizAfterDay(mark(0), 0, { 'mark:2:quiz': 1 }), null);
  assert.equal(quizAfterDay(mark(1), 1, {}), null);
  assert.equal(quizAfterDay({ ...mark(0), starterKey: 'anxiety' }, 0, {}), null);
});

// Mark 1 as four short days, then a chapter a day.
const ramp = () => ({
  starterKey: 'book-mark',
  days: [1, 1, 1, 1, 2, 3, 4].map((chapter, i) => ({ index: i, bookId: 'mark', chapter, completed: false })),
});

test('on the ramp, the Mark 1 quiz and the part follow the last day of the chapter', () => {
  for (const i of [0, 1, 2]) assert.equal(quizAfterDay(ramp(), i, {}), null);
  assert.equal(quizAfterDay(ramp(), 3, {}), 'mark:1:quiz');
  assert.equal(sealMoment({ ...base, journey: ramp(), dayIndex: 6 }).milestone, 'Part done · Who Is This Man?');
});

test('finishing the first chapter on the ramp is the first rate-app peak, ahead of its quiz', () => {
  const threeDone = ramp();
  threeDone.days.forEach(d => { d.completed = d.index < 3; });
  assert.deepEqual(sealMoment({ ...base, journey: threeDone, dayIndex: 3 }), { milestone: 'First chapter done', peak: true });
  assert.equal(sealMoment({ ...base, journey: ramp(), dayIndex: 2 }).peak, false);
  // Mark 1 read as one day (the earliest edition) is too early for the ask.
  assert.deepEqual(sealMoment({ ...base, journey: mark(0), dayIndex: 0 }), { milestone: null, peak: false });
});
