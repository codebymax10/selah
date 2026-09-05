import assert from 'node:assert/strict';
import test from 'node:test';

// The helper imports the starter catalogue through the `@/` alias, which the
// helper below teaches node to resolve. `__DEV__` gates the starter's own
// import-time integrity guard.
import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { STARTER_JOURNEYS, buildJourneyFromStarter } = await import('../constants/StarterJourneys.ts');
const { refreshStarterContent, refreshStarterJourney } = await import('../lib/journey/refreshStarterContent.ts');

const starter = STARTER_JOURNEYS.find(s => s.key === 'who-is-jesus');

function stale() {
  const journey = buildJourneyFromStarter('who-is-jesus', 'NLT', null);
  journey.days = journey.days.map((d, i) => ({
    ...d,
    theme: `old theme ${i}`,
    explanation: `old explanation ${i}`,
    pause: undefined,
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
    assert.equal(day.pause, starter.days[i].pause);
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
