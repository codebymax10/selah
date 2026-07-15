import assert from 'node:assert/strict';
import test from 'node:test';

import {
  mergeJourneyStates,
  nextJourneyUpdatedAt,
} from '../lib/journeySyncHelpers.ts';

function journey(id = 'journey-1') {
  return {
    id,
    title: 'A quiet path',
    subtitle: 'Seven days',
    createdAt: 10,
    translation: 'nlt',
    basis: { reason: 'habit', experience: 'some', needs: ['reading'] },
    days: [
      {
        index: 0,
        theme: 'Begin',
        bookId: 'john',
        bookName: 'John',
        chapter: 1,
        verseStart: 1,
        completed: false,
      },
    ],
  };
}

function state(active, updatedAt, history = []) {
  return { version: 1, active, history, updatedAt };
}

test('journey revisions remain strictly monotonic within one millisecond', () => {
  assert.equal(nextJourneyUpdatedAt(100, 100), 101);
  assert.equal(nextJourneyUpdatedAt(100, 150), 150);
});

test('same-journey edits preserve completion, prayer, and reflection across devices', () => {
  const localJourney = journey();
  localJourney.days[0] = {
    ...localJourney.days[0],
    completed: true,
    completedAt: 30,
  };
  const remoteJourney = journey();
  remoteJourney.days[0] = {
    ...remoteJourney.days[0],
    prayer: 'Keep me close.',
    reflection: { questions: ['What changed?'], answers: ['I listened.'] },
  };

  const merged = mergeJourneyStates(
    state(localJourney, 30),
    state(remoteJourney, 20),
    40,
  );

  assert.equal(merged.active.days[0].completed, true);
  assert.equal(merged.active.days[0].completedAt, 30);
  assert.equal(merged.active.days[0].prayer, 'Keep me close.');
  assert.deepEqual(
    merged.active.days[0].reflection,
    { questions: ['What changed?'], answers: ['I listened.'] },
  );
  assert.equal(merged.updatedAt, 40);
});

test('completed history is unioned and a completed journey is not revived as active', () => {
  const completed = {
    ...journey('finished'),
    completedAt: 50,
    days: [{ ...journey('finished').days[0], completed: true, completedAt: 50 }],
  };
  const merged = mergeJourneyStates(
    state(journey('finished'), 40),
    state(null, 50, [completed]),
    60,
  );

  assert.equal(merged.active, null);
  assert.deepEqual(merged.history.map(item => item.id), ['finished']);
  assert.equal(merged.history[0].days[0].completed, true);
});

test('a newer empty-state tombstone prevents stale journey resurrection', () => {
  const stale = state(journey(), 20);
  const cleared = state(null, 30);
  assert.deepEqual(mergeJourneyStates(stale, cleared, 40), cleared);
});

test('work created after an older clear tombstone remains active', () => {
  const cleared = state(null, 20);
  const newerWork = state(journey(), 30);
  assert.deepEqual(mergeJourneyStates(newerWork, cleared, 40), newerWork);
});
