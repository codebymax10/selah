import assert from 'node:assert/strict';
import test from 'node:test';

// The helper imports the starter catalogue through the `@/` alias, which the
// helper below teaches node to resolve. `__DEV__` gates the starter's own
// import-time integrity guard.
import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { STARTER_JOURNEYS, buildJourneyFromStarter } = await import('../constants/StarterJourneys.ts');
const { refreshStarterContent, refreshStarterJourney } = await import('../lib/journey/refreshStarterContent.ts');
const { mergeJourneyStates } = await import('../lib/journeySyncHelpers.ts');

const starter = STARTER_JOURNEYS.find(s => s.key === 'who-is-jesus');

function stale() {
  const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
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
  assert.equal(refreshStarterJourney(reshaped), reshaped);

  const moved = stale();
  moved.days[2] = { ...moved.days[2], chapter: 9 };
  assert.equal(refreshStarterJourney(moved), moved);
});

test('an untouched previous reading path receives the complete new edition', () => {
  const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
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
  const previous = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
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
    const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
    journey.days[0].chapter = 3;
    Object.assign(journey.days[1], activity);
    assert.equal(refreshStarterJourney(journey), journey);
  }
  const finished = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
  finished.days[0].chapter = 3;
  finished.completedAt = 100;
  assert.equal(refreshStarterJourney(finished), finished);
});

test('title-only editorial changes are refreshed and then stable', () => {
  const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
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
