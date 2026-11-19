import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';
import { routeRedirectTarget } from '../lib/routeGate.ts';

globalThis.__DEV__ = false;
const profile = { name: 'Reader', reason: 'understand', experience: 'new', needs: ['explanations'] };
const selection = { version: 1, starterKey: 'who-is-jesus', choice: 'read', phase: 'pending', createdAt: 100 };
function fixture() {
  let scope = 'a', generation = 0;
  let state = { version: 1, active: null, history: [], updatedAt: 0 };
  let failSelection = false;
  const disk = new Map();
  const events = [];
  const storage = {
    getItem: async key => disk.get(key) ?? null,
    setItem: async (key, value) => {
      if (failSelection && JSON.parse(value)?.phase === 'reading') throw Error('disk unavailable');
      disk.set(key, value);
    },
  };
  const h = createHarness({
    '@react-native-async-storage/async-storage': storage,
    '@/lib/localDataScope': {
      getActiveLocalDataScope: () => scope,
      scopedStorageKey: key => `${scope}:${key}`,
      captureLocalDataOwner: () => { const original = generation; return () => original === generation; },
    },
    '@/lib/useOnboardingProfile': { readOnboardingProfile: async () => profile },
    '@/lib/localDataStore': {
      readJourneyData: async () => state,
      readTranslationData: async () => 'nlt',
      writeJourneyData: async next => { state = next; },
      notifyLocalData() {}, subscribeLocalData: () => () => {},
    },
    '@/lib/journeySync': { persistJourneyChange: async (_id, next) => { state = next; } },
    '@/lib/analytics': { track: (name, props) => events.push({ name, props }), setPersonProperties: () => {} },
  });
  const module = h.load('lib/firstReading.ts');
  return { h, module, disk, events, state: () => state,
    seed: value => module.writeFirstReading(value),
    setJourney: next => { state = next; },
    fail: value => { failSelection = value; },
    switchScope: next => { scope = next; generation++; },
  };
}

test('every reader starts on the reading path at Mark; only the why follows their answers', () => {
  const f = fixture();
  const { recommendFirstReading } = f.h.load('lib/firstReadingRecommendation.ts');
  const answers = [
    profile,
    { ...profile, needs: ['prayer'] },
    { ...profile, experience: 'some' },
    { ...profile, reason: 'guidance' },
    { ...profile, reason: 'closer', experience: 'regularly' },
  ];
  for (const a of answers) assert.equal(recommendFirstReading(a).starter.key, 'book-mark');
  const whys = ['new', 'some', 'regularly'].map(experience => recommendFirstReading({ ...profile, experience }).why);
  assert.equal(new Set(whys).size, 3);
  assert.ok(whys.every(w => w.startsWith('Because you')));
});

test('gate keeps authentication first and opens the saved reading without a Home detour', () => {
  assert.equal(routeRedirectTarget('onboarding', false, true, true), null);
  assert.equal(routeRedirectTarget('onboarding', true, false, true), '/(auth)/sign-in');
  assert.equal(routeRedirectTarget('onboarding', true, true, true), '/first-reading');
  assert.equal(routeRedirectTarget('auth', true, true, true), null);
  assert.equal(routeRedirectTarget('first-reading', true, true, true), null);
  assert.equal(routeRedirectTarget('journey', true, true, false), null);
  assert.equal(routeRedirectTarget(undefined, true, true, false), '/(tabs)');
});

for (const signedIn of [false, true]) test(`first reading starts one real plan, preserving history and translation (signed in: ${signedIn})`, async () => {
  const f = fixture(); await f.seed(selection);
  const routes = await Promise.all([f.module.openFirstReading('a', signedIn), f.module.openFirstReading('a', signedIn)]);
  assert.deepEqual(routes, ['/(tabs)', '/(tabs)']);
  assert.equal(f.state().active.translation, 'nlt');
  assert.equal(f.state().active.days[0].completed, false);
  assert.ok(f.state().active.days[0].explanation.length > 100);
  const id = f.state().active.id;
  assert.equal((await f.module.readFirstReading()).journeyId, id);
  await f.module.openFirstReading('a', signedIn);
  assert.equal(f.state().active.id, id);
  // The plan is made for them, not chosen: journey_started is only for plans a reader picks.
  assert.equal(f.events.filter(e => e.name === 'journey_started').length, 0);
});

test('exploring stores the recommendation without creating or completing a plan; Home can start it later', async () => {
  const f = fixture(); await f.seed({ ...selection, choice: 'explore' });
  assert.equal(await f.module.openFirstReading('a', false), '/(tabs)');
  assert.equal(f.state().active, null);
  assert.equal((await f.module.readFirstReading()).phase, 'ready');
  assert.equal(f.events.length, 0);
  assert.equal(await f.module.openFirstReading('a', false, true), '/journey/0');
  assert.ok(f.state().active);
});

test('returning accounts keep their existing journey and land on its road', async () => {
  const f = fixture(); await f.seed(selection);
  const active = { id: 'existing', days: [{ completed: true }, { completed: false }] };
  f.setJourney({ version: 1, active, history: [], updatedAt: 9 });
  assert.equal(await f.module.openFirstReading('a', true), '/(tabs)');
  assert.equal(await f.module.openFirstReading('a', true, true), '/journey/1');
  assert.equal(f.state().active, active);
  assert.equal((await f.module.readFirstReading()).phase, 'finished');
});

test('a returning account with completed history is not enrolled in another plan automatically', async () => {
  const f = fixture(); await f.seed(selection);
  const state = { version: 1, active: null, history: [{ id: 'finished' }], updatedAt: 8 };
  f.setJourney(state);
  assert.equal(await f.module.openFirstReading('a', true), '/(tabs)');
  assert.equal(f.state(), state);
});

test('a retry after saving the plan but failing the handoff marker reuses the same plan', async () => {
  const f = fixture(); await f.seed(selection); f.fail(true);
  await assert.rejects(f.module.openFirstReading('a', false), /disk unavailable/);
  const id = f.state().active.id;
  f.fail(false);
  assert.equal(await f.module.openFirstReading('a', false), '/(tabs)');
  assert.equal(f.state().active.id, id);
  assert.equal((await f.module.readFirstReading()).phase, 'reading');
});

test('first-reading choices are isolated by account and invalid saved choices safely fall back', async () => {
  const f = fixture(); await f.seed(selection); f.switchScope('b');
  assert.equal(await f.module.readFirstReading(), null);
  assert.equal(await f.module.openFirstReading('b', false), '/(tabs)');
  f.disk.set('b:selah_first_reading_v1', JSON.stringify({ ...selection, starterKey: 'removed' }));
  assert.equal(await f.module.readFirstReading(), null);
  f.switchScope('a'); assert.equal((await f.module.readFirstReading()).starterKey, selection.starterKey);
});

function nodes(node) {
  return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)] : [];
}
