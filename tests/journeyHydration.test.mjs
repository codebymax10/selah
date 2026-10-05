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
    const f = fixture(), old = f.starter(); old.days[0].chapter = 3; delete old.starterRefreshVersion;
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
  const f = fixture(), old = f.starter(); old.days[0].chapter = 3; delete old.starterRefreshVersion;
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
  const f = fixture(), old = f.starter(); old.days[0].chapter = 3; delete old.starterRefreshVersion;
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

test('late writes reject a replacement plan even before its subscription refresh arrives', async () => {
  const f = fixture(), old = f.starter();
  await f.seed(state(old, 10));
  const day = f.h.mount(f.module.useJourney), chooser = f.h.mount(f.module.useJourney);
  await flush();
  const target = { journeyId: old.id, dayIndex: 0, passageKey: 'john:1:35-42' };
  const replacement = f.starter(); replacement.id = 'replacement';
  chooser.result.commit(replacement);
  const writesBefore = f.writes.length;
  assert.equal(day.result.setDayExplanation(target, 'Obsolete devotional'), false);
  assert.equal(day.result.markDayPassageRead(target), false);
  assert.equal(f.writes.length, writesBefore);
  assert.deepEqual(f.writes.at(-1).active, replacement);
  day.unmount(); chooser.unmount();
});

test('targeted journey writes validate the passage and accept valid main and extra readings', async () => {
  const f = fixture(), journey = f.starter();
  journey.days[0].readings = [{ bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1, verseEnd: 3 }];
  await f.seed(state(journey, 10));
  const view = f.h.mount(f.module.useJourney); await flush();
  const { passageReadKey } = f.h.load('lib/journey/types.ts');
  const target = { journeyId: journey.id, dayIndex: 0, passageKey: passageReadKey(journey.days[0]) };
  assert.equal(view.result.setDayExplanation({ ...target, passageKey: 'wrong' }, 'Bad'), false);
  assert.equal(view.result.markDayPassageRead({ ...target, passageKey: 'wrong' }), false);
  assert.equal(view.result.setDayExplanation(target, 'Correct devotional'), true);
  assert.equal(view.result.markDayPassageRead(target), true);
  assert.equal(view.result.markDayPassageRead(target), false);
  const extra = journey.days[0].readings[0];
  assert.equal(view.result.markDayPassageRead({ ...target, passageKey: passageReadKey(extra) }), true);
  assert.deepEqual(view.render().active.days[0].readDone, [target.passageKey, passageReadKey(extra)]);
  assert.equal(view.result.active.days[0].explanation, 'Correct devotional');
  view.unmount();
});

test('a devotional finished after the day screen closed is saved once, only to its own day', async () => {
  const f = fixture(), journey = f.starter();
  delete journey.days[1].explanation;
  await f.seed(state(journey, Date.now()));
  const { passageReadKey } = f.h.load('lib/journey/types.ts');
  const day = journey.days[1];
  const target = { journeyId: journey.id, dayIndex: day.index, passageKey: passageReadKey(day) };
  const ctx = { owner: () => true, userId: null, isSignedIn: false };

  assert.equal(await f.module.saveDayExplanationDetached(target, 'Written while away.', ctx), true);
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].active.days[1].explanation, 'Written while away.');

  // Never overwrites an explanation that is already there.
  f.disk(f.writes[0]);
  assert.equal(await f.module.saveDayExplanationDetached(target, 'A second copy.', ctx), false);
  // Never lands in another account's scope or another journey.
  assert.equal(await f.module.saveDayExplanationDetached(target, 'x', { ...ctx, owner: () => false }), false);
  assert.equal(await f.module.saveDayExplanationDetached({ ...target, journeyId: 'other' }, 'x', ctx), false);
  assert.equal(f.writes.length, 1);
});
