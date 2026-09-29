import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, flush } from './helpers/hookHarness.mjs';

globalThis.__DEV__ = false;

// Postgres jsonb stores object keys shortest-first, then bytewise, so the RPC
// and the pull hand back the device's state with its keys reordered.
function jsonbOrder(value) {
  if (Array.isArray(value)) return value.map(jsonbOrder);
  if (!value || typeof value !== 'object') return value;
  const keys = Object.keys(value).sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
  return Object.fromEntries(keys.map(key => [key, jsonbOrder(value[key])]));
}

// Sep 2026: a device holding a starter plan saved before the starter refresh
// (leftover `pause`, no refresh stamp) mounted useJourney, and the key-order
// sensitive comparison never settled: ~73k pull + sync_journey_state pairs a
// day from one simulator. Mounted screens must sync once and go quiet.
test('mounted journey screens do not loop against a key-reordering server', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 2_000_000 });
  let local = null, intent = null, remote = null, gets = 0, rpcs = 0;
  const listeners = new Set();
  const storage = {
    getItem: async key => key.includes('sync') ? intent : local,
    multiSet: async pairs => { for (const [key, value] of pairs) { if (key.includes('sync')) intent = value; else local = value; } },
    setItem: async (key, value) => { if (key.includes('sync')) intent = value; else local = value; },
    removeItem: async key => { if (key.includes('sync')) intent = null; },
  };
  const auth = { user: { id: 'account-a' }, isSignedIn: true };
  const h = createHarness({
    '@react-native-async-storage/async-storage': storage,
    '@/lib/localDataScope': { isActiveLocalDataUser: () => true, scopedUserStorageKey: key => key },
    '@/lib/localDataStore': {
      JOURNEY_STORAGE_KEY: 'journey',
      // Like the real normalizer: top-level keys are rebuilt, nested order is kept.
      normalizeJourneyState: s => ({ version: 1, active: s.active, history: s.history, updatedAt: s.updatedAt }),
      notifyLocalData: () => listeners.forEach(listener => listener()),
      readJourneyData: async () => JSON.parse(local),
      readTranslationData: async () => 'nlt',
      subscribeLocalData: (_area, listener) => { listeners.add(listener); return () => listeners.delete(listener); },
      writeJourneyData: async state => { local = JSON.stringify(state); },
    },
    '@/lib/AuthContext': { useAuth: () => auth },
    '@/lib/useLocalDataOwner': { useLocalDataOwner: () => () => true },
    '@/lib/supabase': { supabase: {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => {
        gets += 1;
        return { data: { state: structuredClone(remote) }, error: null };
      } }) }) }),
      rpc: async (_name, { p_state }) => {
        rpcs += 1;
        if (p_state.updatedAt >= remote.updatedAt) remote = jsonbOrder(p_state);
        return { data: structuredClone(remote), error: null };
      },
    } },
    '@/lib/userDataSyncHelpers': { retryDelayMs: () => 10_000 },
    '@/lib/journey/generateJourney': {}, '@/lib/journey/reviseJourney': {}, '@/lib/useOnboardingProfile': {},
  });
  const { buildJourneyFromStarter } = h.load('constants/StarterJourneys.ts');
  const journey = buildJourneyFromStarter('who-is-jesus', 'nlt', null);
  delete journey.starterRefreshVersion;
  journey.days = journey.days.map((day, index) => ({
    ...day, pause: 'An old closing question',
    ...(index < 2 ? { completed: true, completedAt: 1_000 + index, readDone: [`day-${index}`] } : {}),
  }));
  const saved = { version: 1, active: journey, history: [], updatedAt: 1_500 };
  local = JSON.stringify(saved);
  remote = jsonbOrder(saved);

  const module = h.load('lib/useJourney.ts');
  await module.primeJourneySnapshot();
  const views = [h.mount(module.useJourney), h.mount(module.useJourney), h.mount(module.useJourney)];
  for (let i = 0; i < 200; i++) { await flush(); t.mock.timers.tick(50); }
  views.forEach(view => view.unmount());

  assert.ok(gets <= 3, `expected a settled sync, got ${gets} pulls`);
  assert.ok(rpcs <= 1, `expected a settled sync, got ${rpcs} uploads`);
  assert.equal(intent, null, 'nothing left pending');
});
