import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

globalThis.__DEV__ = false;
function fixture() {
  let local;
  let read = async () => structuredClone(local);
  const writes = [], subscribers = new Set();
  const auth = { user: null, isSignedIn: false };
  const h = createHarness({
    '@/lib/AuthContext': { useAuth: () => auth },
    '@/lib/localDataStore': {
      readJourneyData: () => read(), readTranslationData: async () => 'nlt',
      subscribeLocalData: (_key, fn) => { subscribers.add(fn); return () => subscribers.delete(fn); },
      writeJourneyData: async next => { writes.push(structuredClone(next)); },
    },
    '@/lib/journeySync': {}, '@/lib/journey/generateJourney': {},
    '@/lib/journey/reviseJourney': {}, '@/lib/useOnboardingProfile': {},
  });
  const { buildJourneyFromStarter } = h.load('constants/StarterJourneys.ts');
  const module = h.load('lib/useJourney.ts');
  return { h, module, writes, subscribers, starter: () => buildJourneyFromStarter('who-is-jesus', 'nlt', null),
    seed: async value => { local = value; await module.primeJourneySnapshot(); },
    disk: value => { local = value; }, defer: request => { read = () => request.promise; },
  };
}
const state = (active, updatedAt, history = []) => ({ version: 1, active, history, updatedAt });
for (const kind of ['completion', 'history', 'clear']) {
  test(`stale starter hydration cannot overwrite a newer ${kind}`, async () => {
    const f = fixture(), old = f.starter(); old.days[0].chapter = 3;
    const current = f.starter(); current.days[0].completed = true; current.days[0].completedAt = 20;
    const latest = kind === 'clear' ? state(null, 20)
      : kind === 'history' ? state(null, 20, [{ ...current, completedAt: 20 }]) : state(current, 20);
    await f.seed(latest); f.disk(state(old, 10));
    const view = f.h.mount(f.module.useJourney); await flush();
    assert.equal(f.writes.length, 0, 'a rejected disk read must not be persisted as a migration');
    assert.deepEqual(view.render().active, latest.active);
    assert.deepEqual(view.result.history, latest.history);
    view.unmount();
  });
}
test('an accepted starter migration is durable and preserves revision ordering', async () => {
  const f = fixture(), old = f.starter(); old.days[0].chapter = 3;
  const future = Date.now() + 100000;
  await f.seed(state(old, future));
  const view = f.h.mount(f.module.useJourney); await flush();
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].active.days[0].chapter, 1);
  assert.equal(f.writes[0].active.id, `${old.id}:devotional-2026-09`);
  assert.ok(f.writes[0].updatedAt > future);
  assert.deepEqual(view.render().active, f.writes[0].active);
  view.unmount();
});
test('a delayed hydration sees another mounted hook\'s newer progress', async () => {
  const f = fixture(), old = f.starter(); old.days[0].chapter = 3;
  await f.seed(state(old, 10));
  const pending = deferred(); f.defer(pending);
  const home = f.h.mount(f.module.useJourney), day = f.h.mount(f.module.useJourney);
  day.result.markDayComplete(0);
  pending.resolve(state(old, 10)); await flush();
  assert.equal(f.writes.length, 1, 'only the completion is written');
  assert.equal(home.render().active.days[0].completed, true);
  assert.equal(day.render().active.days[0].completed, true);
  assert.equal(f.writes[0].active.days[0].completed, true);
  home.unmount(); day.unmount();
});
test('subscription refresh cannot roll back a completion recorded during its read', async () => {
  const f = fixture(), original = state(f.starter(), 10);
  await f.seed(original);
  const view = f.h.mount(f.module.useJourney); await flush();
  const pending = deferred(); f.defer(pending);
  const refreshes = [...f.subscribers].map(fn => fn());
  view.result.markDayComplete(0);
  pending.resolve(original); await Promise.all(refreshes);
  assert.equal(view.render().active.days[0].completed, true);
  view.unmount();
});
