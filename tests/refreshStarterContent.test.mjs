import assert from 'node:assert/strict';
import test from 'node:test';

// The helper imports the starter catalogue through the `@/` alias, which the
// helper below teaches node to resolve. `__DEV__` gates the starter's own
// import-time integrity guard.
import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { STARTER_CONTENT_VERSION, STARTER_JOURNEYS, buildJourneyFromStarter } = await import('../constants/StarterJourneys.ts');
const { refreshStarterContent, refreshStarterJourney } = await import('../lib/journey/refreshStarterContent.ts');
const { mergeJourneyStates } = await import('../lib/journeySyncHelpers.ts');

function legacyJourney() {
  const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
  delete journey.starterRefreshVersion;
  return journey;
}

const starter = STARTER_JOURNEYS.find(s => s.key === 'who-is-jesus');

function stale() {
  const journey = legacyJourney();
  journey.days = journey.days.map((d, i) => ({
    ...d,
    theme: `old theme ${i}`,
    explanation: `old explanation ${i}`,
    readings: undefined,
    completed: i < 2,
    completedAt: i < 2 ? 1000 + i : undefined,
    reflection: i === 0 ? { questions: ['q'], answers: ['mine'] } : undefined,
  }));
  return journey;
}

test('a stale starter journey picks up the rewritten chapters, keeping reader data', () => {
  const journey = stale();
  const fresh = refreshStarterJourney(journey);
  assert.notEqual(fresh, journey);
  fresh.days.forEach((day, i) => {
    assert.equal(day.theme, starter.days[i].theme);
    assert.equal(day.explanation, starter.days[i].explanation);
    assert.equal(day.pause, undefined);
    assert.deepEqual(day.readings, starter.days[i].readings);
  });
  assert.equal(fresh.days[0].completed, true);
  assert.equal(fresh.days[0].completedAt, 1000);
  assert.deepEqual(fresh.days[0].reflection, { questions: ['q'], answers: ['mine'] });
  assert.equal(fresh.days[3].completed, false);
});

test('an up-to-date starter journey is returned by identity', () => {
  const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
  assert.equal(refreshStarterJourney(journey), journey);
  const state = { version: 1, active: journey, history: [], updatedAt: 5 };
  assert.equal(refreshStarterContent(state), state);
});

test('custom journeys and reshaped starters are left alone', () => {
  const custom = { ...buildJourneyFromStarter('who-is-jesus', 'NLT', null), starterKey: undefined };
  custom.days[0].explanation = 'ai text';
  assert.equal(refreshStarterJourney(custom), custom);

  const reshaped = stale();
  reshaped.days = reshaped.days.slice(0, 5);
  assert.deepEqual(refreshStarterJourney(reshaped), { ...reshaped, starterRefreshVersion: STARTER_CONTENT_VERSION });

  const moved = stale();
  moved.days[2] = { ...moved.days[2], chapter: 9 };
  assert.deepEqual(refreshStarterJourney(moved), { ...moved, starterRefreshVersion: STARTER_CONTENT_VERSION });
});

test('an untouched previous reading path receives the complete new edition', () => {
  const journey = legacyJourney();
  journey.title = 'Old title';
  journey.days[0] = { ...journey.days[0], chapter: 3, explanation: 'Old devotional', readings: [] };
  const fresh = refreshStarterJourney(journey);
  assert.notEqual(fresh.id, journey.id, 'new passages must not share the old sync identity');
  assert.equal(refreshStarterJourney(journey).id, fresh.id, 'devices agree on the new identity');
  assert.equal(fresh.translation, journey.translation);
  assert.equal(fresh.createdAt, journey.createdAt);
  assert.deepEqual(fresh.basis, journey.basis);
  assert.equal(fresh.title, starter.title);
  assert.deepEqual(fresh.days, buildJourneyFromStarter('who-is-jesus', 'NLT', null).days);
  assert.equal(refreshStarterJourney(fresh), fresh);
  assert.equal(journey.days[0].chapter, 3, 'input remains unchanged');
});

test('sync never attaches old-edition responses to the new passages', () => {
  const previous = legacyJourney();
  previous.days[0].chapter = 3;
  const fresh = refreshStarterJourney(previous);
  previous.days[0].reflection = { questions: ['old passage question'], answers: ['private response'] };
  previous.days.forEach(day => { day.completed = true; day.completedAt = 50; });
  previous.completedAt = 50;
  const merged = mergeJourneyStates(
    { version: 1, active: fresh, history: [], updatedAt: 100 },
    { version: 1, active: null, history: [previous], updatedAt: 90 },
  );
  assert.equal(merged.active.id, fresh.id);
  assert.equal(merged.active.days[0].reflection, undefined);
  assert.equal(merged.active.days[0].completed, false);
  assert.equal(merged.history[0].days[0].chapter, 3);
  assert.deepEqual(merged.history[0].days[0].reflection.answers, ['private response']);
});

test('every kind of reader activity preserves a previous reading path', () => {
  for (const activity of [
    { completed: true },
    { completedAt: 100 },
    { reflection: { questions: ['original question'], answers: ['personal answer'] } },
    { prayer: 'saved prayer' },
    { readDone: ['john:3:1-5'] },
  ]) {
    const journey = legacyJourney();
    journey.days[0].chapter = 3;
    Object.assign(journey.days[1], activity);
    assert.deepEqual(refreshStarterJourney(journey), { ...journey, starterRefreshVersion: STARTER_CONTENT_VERSION });
  }
  const finished = legacyJourney();
  finished.days[0].chapter = 3;
  finished.completedAt = 100;
  assert.deepEqual(refreshStarterJourney(finished), { ...finished, starterRefreshVersion: STARTER_CONTENT_VERSION });
});

test('title-only editorial changes are refreshed and then stable', () => {
  const journey = legacyJourney();
  journey.title = 'Old title';
  const fresh = refreshStarterJourney(journey);
  assert.equal(fresh.title, starter.title);
  assert.equal(refreshStarterJourney(fresh), fresh);
});

test('removing an optional starter hook clears saved teasers without losing reader content', () => {
  const journey = stale();
  const originalHook = starter.days[0].hook;
  try {
    delete starter.days[0].hook;
    const fresh = refreshStarterJourney(journey);
    assert.equal(Object.hasOwn(fresh.days[0], 'hook'), false);
    assert.equal(fresh.days[0].theme, starter.days[0].theme);
    assert.equal(fresh.days[0].completed, true);
    assert.deepEqual(fresh.days[0].reflection.answers, ['mine']);
    assert.equal(refreshStarterJourney(fresh), fresh);
    assert.equal(journey.days[0].hook, originalHook, 'source plan stays unchanged');
  } finally {
    starter.days[0].hook = originalHook;
  }
});

test('the refresh stamp survives storage and skips all day comparisons on repeated applies', () => {
  const checked = refreshStarterJourney(legacyJourney());
  const restored = JSON.parse(JSON.stringify(checked));
  Object.defineProperty(restored, 'days', { get() { throw new Error('already checked days must not be visited'); } });
  const state = { version: 1, active: restored, history: [restored], updatedAt: 5 };
  assert.equal(refreshStarterContent(state), state);
  assert.equal(refreshStarterContent(state), state);
});

test('a preserved old reading path is stamped once without altering its days', () => {
  const old = legacyJourney();
  old.days[0].chapter = 3;
  old.days[0].readDone = ['john:3:1-5'];
  const checked = refreshStarterJourney(old);
  assert.equal(checked.days, old.days);
  assert.equal(checked.id, old.id);
  assert.equal(refreshStarterJourney(checked), checked);
});

test('merging an unstamped old device invalidates the refresh stamp', () => {
  const fresh = buildJourneyFromStarter('who-is-jesus', 'nlt', null);
  const oldDevice = structuredClone(fresh);
  delete oldDevice.starterRefreshVersion;
  oldDevice.title = 'Old title';
  oldDevice.days[0].reflection = { questions: ['q'], answers: ['mine'] };
  const merged = mergeJourneyStates(
    { version: 1, active: fresh, history: [], updatedAt: 10 },
    { version: 1, active: oldDevice, history: [], updatedAt: 20 },
  );
  assert.equal(merged.active.starterRefreshVersion, undefined);
  const checked = refreshStarterContent(merged);
  assert.equal(checked.active.title, starter.title);
  assert.deepEqual(checked.active.days[0].reflection.answers, ['mine']);
  assert.equal(refreshStarterContent(checked), checked);
});

test('a book plan started before more days were written gains the new days, keeping progress', () => {
  const mark = STARTER_JOURNEYS.find(s => s.key === 'book-mark');
  const journey = buildJourneyFromStarter('book-mark', 'NLT', null);
  delete journey.starterRefreshVersion;
  journey.days = journey.days.slice(0, 2);
  journey.days[0] = { ...journey.days[0], completed: true, completedAt: 1000, explanation: 'old text' };
  const fresh = refreshStarterJourney(journey);
  assert.equal(fresh.days.length, mark.days.length);
  assert.equal(fresh.days[0].completed, true);
  assert.equal(fresh.days[0].completedAt, 1000);
  assert.equal(fresh.days[0].explanation, mark.days[0].explanation);
  fresh.days.slice(2).forEach((day, k) => {
    assert.equal(day.index, k + 2);
    assert.equal(day.completed, false);
    assert.equal(day.chapter, mark.days[k + 2].chapter);
    assert.deepEqual(day.marks, mark.days[k + 2].marks);
  });
  // A finished plan stays as it was read.
  const finished = { ...journey, completedAt: 2000 };
  assert.equal(refreshStarterJourney(finished).days.length, 2);
});

// Mark's opening ramp (Nov 26, 2026): Mark 1 became four short days.
function wholeChapterMark({ started }) {
  const markStarter = STARTER_JOURNEYS.find(s => s.key === 'book-mark');
  const journey = buildJourneyFromStarter('book-mark', 'NLT', null);
  journey.days = markStarter.earlierEditions[0].map((d, index) => ({
    ...d, index, explanation: index === 1 ? 'an old wrap-up' : d.explanation,
    completed: started && index === 0, completedAt: started && index === 0 ? 1000 : undefined,
  }));
  journey.starterRefreshVersion = STARTER_CONTENT_VERSION - 1;
  return { journey, markStarter };
}

test('a Mark plan under way on the whole-chapter Day 1 keeps its days and still gets text fixes', () => {
  const { journey, markStarter } = wholeChapterMark({ started: true });
  const next = refreshStarterJourney(journey);
  assert.equal(next.id, journey.id);
  assert.equal(next.days.length, markStarter.earlierEditions[0].length);
  assert.equal(next.days[0].verseEnd, undefined);
  assert.equal(next.days[0].completed, true);
  assert.equal(next.days[1].chapter, 2);
  assert.equal(next.days[1].explanation, markStarter.earlierEditions[0][1].explanation);
});

test('an untouched whole-chapter Mark plan moves to the short opening days', () => {
  const { journey, markStarter } = wholeChapterMark({ started: false });
  const next = refreshStarterJourney(journey);
  assert.notEqual(next.id, journey.id);
  assert.equal(next.days.length, markStarter.days.length);
  assert.equal(next.days[0].verseEnd, 8);
  assert.equal(next.days[0].ask, markStarter.days[0].ask);
});

test('a new Mark plan starts on the short opening days', () => {
  const journey = buildJourneyFromStarter('book-mark', 'NLT', null);
  assert.deepEqual(journey.days.slice(0, 5).map(d => [d.chapter, d.verseStart, d.verseEnd]), [[1, 1, 8], [1, 9, 20], [1, 21, 34], [1, 35, 45], [2, 1, undefined]]);
  assert.ok(journey.days[0].ask);
  assert.equal(refreshStarterJourney({ ...journey, starterRefreshVersion: 0 }).days[0].verseEnd, 8);
});
