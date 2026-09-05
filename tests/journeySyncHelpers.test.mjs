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

  assert.equal(merged.active, null);
  assert.equal(merged.history[0].days[0].completed, true);
  assert.equal(merged.history[0].days[0].completedAt, 30);
  assert.equal(merged.history[0].days[0].prayer, 'Keep me close.');
  assert.deepEqual(
    merged.history[0].days[0].reflection,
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

// Device B finished the journey and synced; device A still holds it as active
// with a reflection and prayer written offline. B's state is newer, so A's
// active copy loses the newer-wins decision — its writing must still survive by
// folding into the completed history copy.
test('offline writing on a journey another device finished is not dropped', () => {
  const localJourney = journey('finished');
  localJourney.days[0] = {
    ...localJourney.days[0],
    prayer: 'Keep me close.',
    reflection: { questions: ['What changed?'], answers: ['I listened.'] },
  };
  const completed = {
    ...journey('finished'),
    completedAt: 50,
    days: [{ ...journey('finished').days[0], completed: true, completedAt: 50 }],
  };

  const merged = mergeJourneyStates(
    state(localJourney, 40),
    state(null, 50, [completed]),
    60,
  );

  assert.equal(merged.active, null);
  assert.deepEqual(merged.history.map(item => item.id), ['finished']);
  assert.equal(merged.history[0].days[0].completed, true);
  assert.equal(merged.history[0].days[0].completedAt, 50);
  assert.equal(merged.history[0].days[0].prayer, 'Keep me close.');
  assert.deepEqual(
    merged.history[0].days[0].reflection,
    { questions: ['What changed?'], answers: ['I listened.'] },
  );
});

// The same collision the other way around: the local state is the newer one and
// carries the completed copy, while the remote device is still mid-journey.
test('the other device\'s in-progress copy folds in when local holds the completion', () => {
  const remoteJourney = journey('finished');
  remoteJourney.days[0] = { ...remoteJourney.days[0], prayer: 'Steady me.' };
  const completed = {
    ...journey('finished'),
    completedAt: 50,
    days: [{ ...journey('finished').days[0], completed: true, completedAt: 50 }],
  };

  const merged = mergeJourneyStates(
    state(null, 60, [completed]),
    state(remoteJourney, 40),
    70,
  );

  assert.equal(merged.active, null);
  assert.equal(merged.history[0].days[0].completed, true);
  assert.equal(merged.history[0].days[0].prayer, 'Steady me.');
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


test('complementary device completions archive the merged journey with a stable timestamp', () => {
  const base = journey();
  base.days.push({ ...base.days[0], index: 1 });
  const left = structuredClone(base), right = structuredClone(base);
  left.days[0] = { ...left.days[0], completed: true, completedAt: 30 };
  right.days[1] = { ...right.days[1], completed: true, completedAt: 40 };
  const local = state(left, 31), remote = state(right, 41);
  const merged = mergeJourneyStates(local, remote, 50);
  assert.equal(merged.active, null);
  assert.equal(merged.history.length, 1);
  assert.equal(merged.history[0].completedAt, 40);
  assert.ok(merged.history[0].days.every(day => day.completed));
  assert.deepEqual(mergeJourneyStates(remote, local, 50), merged);
  assert.deepEqual(mergeJourneyStates(merged, remote, 60), merged);
  assert.deepEqual(mergeJourneyStates(merged, local, 70), merged);
});

test('passage read ticks are unioned across devices', () => {
  const base = journey();
  const local = {
    version: 1,
    active: { ...base, days: base.days.map((d, i) => (i === 0 ? { ...d, readDone: ['john:1:35-42'] } : d)) },
    history: [],
    updatedAt: 100,
  };
  const remote = {
    version: 1,
    active: { ...base, days: base.days.map((d, i) => (i === 0 ? { ...d, readDone: ['mark:1:40-42'] } : d)) },
    history: [],
    updatedAt: 200,
  };
  const merged = mergeJourneyStates(local, remote, 300);
  assert.deepEqual([...merged.active.days[0].readDone].sort(), ['john:1:35-42', 'mark:1:40-42']);
});

for (const localIsNewer of [true, false]) {
  test(`passage ticks are unioned and deduplicated (local newer: ${localIsNewer})`, () => {
    const a = journey(), b = journey();
    a.days[0].readDone = ['john:1:1-3', 'psalms:23:1-6'];
    b.days[0].readDone = ['psalms:23:1-6', 'mark:1:1-3'];
    const result = mergeJourneyStates(state(a, localIsNewer ? 30 : 20), state(b, localIsNewer ? 20 : 30));
    assert.deepEqual([...result.active.days[0].readDone].sort(), ['john:1:1-3', 'mark:1:1-3', 'psalms:23:1-6']);
    assert.deepEqual(a.days[0].readDone, ['john:1:1-3', 'psalms:23:1-6']);
    assert.deepEqual(mergeJourneyStates(result, result), result);
  });
}
test('offline passage ticks survive when another device archives the journey', () => {
  const a = journey(), b = journey();
  a.days[0].readDone = ['john:1:1-3']; b.days[0].readDone = ['psalms:23:1-6'];
  b.days[0].completed = true; b.completedAt = 30;
  const result = mergeJourneyStates(state(a, 20), state(null, 30, [b]));
  assert.equal(result.active, null);
  assert.deepEqual([...result.history[0].days[0].readDone].sort(), ['john:1:1-3', 'psalms:23:1-6']);
});
test('a legacy day without readDone preserves the upgraded device\'s ticks', () => {
  const a = journey(), b = journey(); a.days[0].readDone = ['john:1:1-3'];
  assert.deepEqual(mergeJourneyStates(state(a, 20), state(b, 30)).active.days[0].readDone, ['john:1:1-3']);
});
