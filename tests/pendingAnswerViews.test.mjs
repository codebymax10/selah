import assert from 'node:assert/strict';
import test from 'node:test';

import { PendingAnswerViewTracker } from '../lib/pendingAnswerViews.ts';

const answer = {
  answerId: 'answer-1',
  passageCount: 3,
  translation: 'web',
};

test('a generated answer counts once when its expanded card is visible', () => {
  const tracker = new PendingAnswerViewTracker();
  tracker.remember(answer);

  assert.deepEqual(tracker.markLaidOut(answer.answerId, true), answer);
  assert.equal(tracker.markLaidOut(answer.answerId, true), null);
  assert.equal(tracker.consumeLaidOut(answer.answerId), null);
});

test('layout on an inactive tab waits until the tab becomes visible', () => {
  const tracker = new PendingAnswerViewTracker();
  tracker.remember(answer);

  assert.equal(tracker.markLaidOut(answer.answerId, false), null);
  assert.deepEqual(tracker.consumeLaidOut(answer.answerId), answer);
  assert.equal(tracker.consumeLaidOut(answer.answerId), null);
});

test('focus alone cannot count an answer whose expanded card never laid out', () => {
  const tracker = new PendingAnswerViewTracker();
  tracker.remember(answer);

  assert.equal(tracker.consumeLaidOut(answer.answerId), null);
  assert.deepEqual(tracker.markLaidOut(answer.answerId, true), answer);
});

test('focusing a replacement answer does not consume a backgrounded answer', () => {
  const tracker = new PendingAnswerViewTracker();
  tracker.remember(answer);
  tracker.markLaidOut(answer.answerId, false);

  assert.equal(tracker.consumeLaidOut('replacement-answer'), null);
  assert.deepEqual(tracker.consumeLaidOut(answer.answerId), answer);
});
