import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

function fixture(t, { pauseLocalRead = false, pauseUpload = false, pauseReadAt = 2 } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const base = { id: 'journey-1', title: 'Test', subtitle: 'Test', createdAt: 1,
    days: [{ index: 0, bookId: 'john', chapter: 1, verseStart: 1, verseEnd: 3, completed: false }] };
  let local = { version: 1, active: structuredClone(base), history: [], updatedAt: 100 };
  local.active.days[0].explanation = 'Local devotional';
  let remote = { version: 1, active: structuredClone(base), history: [], updatedAt: 50 };
  remote.active.days[0].prayer = 'Remote prayer';
  let intent = { kind: 'upsert', revision: 100 }, reads = 0;
  const readStarted = deferred(), releaseRead = deferred(), uploadStarted = deferred(), releaseUpload = deferred();
  const uploads = [];
  const storage = {
    getItem: async key => key.includes('sync') ? (intent ? JSON.stringify(intent) : null) : JSON.stringify(local),
    multiSet: async pairs => { for (const [key, value] of pairs) {
      if (key.includes('sync')) intent = JSON.parse(value); else local = JSON.parse(value);
    } },
    setItem: async (_key, value) => { local = JSON.parse(value); },
    removeItem: async () => { intent = null; },
  };
  const h = createHarness({
    '@react-native-async-storage/async-storage': storage,
    '@/lib/localDataScope': { isActiveLocalDataUser: () => true, scopedUserStorageKey: key => key },
    '@/lib/localDataStore': {
      JOURNEY_STORAGE_KEY: 'journey', normalizeJourneyState: s => s, notifyLocalData() {},
      readJourneyData: async () => {
        const result = structuredClone(local);
        if (++reads === pauseReadAt && pauseLocalRead) { readStarted.resolve(); await releaseRead.promise; }
        return result;
      },
    },
    '@/lib/supabase': { supabase: {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { state: structuredClone(remote) }, error: null }) }) }) }),
      rpc: async (_name, { p_state }) => {
        uploads.push(structuredClone(p_state));
        if (uploads.length === 1 && pauseUpload) { uploadStarted.resolve(); await releaseUpload.promise; }
        remote = JSON.parse(JSON.stringify(p_state)); return { data: remote, error: null };
      },
    } },
    '@/lib/userDataSyncHelpers': { retryDelayMs: () => 10000 },
  });
  const sync = h.load('lib/journeySync.ts');
  t.after(() => sync.prepareJourneySyncForScope());
  return { sync, readStarted, releaseRead, uploadStarted, releaseUpload, uploads,
    local: () => structuredClone(local), remote: () => remote, intent: () => intent,
  };
}

for (const [clear, revision] of [[false, 1000], [false, 2000], [true, 2000]]) {
  test(`the guarded sync uploads the exact revision it acknowledges (${clear ? 'clear' : 'passage tick'}, revision ${revision})`, async t => {
    const f = fixture(t, { pauseLocalRead: true });
    const syncing = f.sync.reconcileJourney('account-a');
    await f.readStarted.promise;
    const next = f.local(); next.updatedAt = revision;
    if (clear) next.active = null;
    else next.active.days[0].readDone = ['john:1:1-3'];
    // Queue a real local mutation behind the read; the sync write must see it.
    const saving = clear ? f.sync.clearJourneyForSync('account-a', next) : f.sync.persistJourneyChange('account-a', next);
    f.releaseRead.resolve(); await saving; await syncing;
    assert.deepEqual(f.remote(), f.local(), 'acknowledged remote state equals the guarded local write');
    assert.equal(f.intent(), null);
    if (clear) assert.equal(f.remote().active, null);
    else {
      assert.deepEqual(f.remote().active.days[0].readDone, ['john:1:1-3']);
      assert.equal(f.remote().active.days[0].prayer, 'Remote prayer');
      assert.equal(f.remote().active.days[0].explanation, 'Local devotional');
    }
  });
}

test('an edit arriving during the upload remains pending and is uploaded on the next pass', async t => {
  const f = fixture(t, { pauseUpload: true });
  const syncing = f.sync.reconcileJourney('account-a');
  await f.uploadStarted.promise;
  const next = f.local(); next.updatedAt = 2000; next.active.days[0].readDone = ['john:1:1-3'];
  await f.sync.persistJourneyChange('account-a', next);
  f.releaseUpload.resolve(); await syncing;
  assert.equal(f.intent()?.revision, 2000, 'older upload cannot clear the new marker');
  assert.equal(f.remote().active.days[0].readDone, undefined);
  t.mock.timers.tick(0); await flush();
  assert.deepEqual(f.remote().active.days[0].readDone, ['john:1:1-3']);
  assert.equal(f.intent(), null);
});

for (const pauseReadAt of [2, 3]) {
  for (const action of ['clear', 'replace']) {
    test(`a ${action} survives time advancing during sync read ${pauseReadAt}`, async t => {
      const f = fixture(t, { pauseLocalRead: true, pauseReadAt });
      const syncing = f.sync.reconcileJourney('account-a');
      await f.readStarted.promise;
      const next = f.local(); next.updatedAt = 1000;
      next.active = action === 'clear' ? null : { ...next.active, id: 'new-journey', title: 'Replacement' };
      const saving = action === 'clear'
        ? f.sync.clearJourneyForSync('account-a', next)
        : f.sync.persistJourneyChange('account-a', next);
      f.releaseRead.resolve();
      t.mock.timers.tick(50);
      await saving; await syncing;
      assert.equal(f.local().active?.id ?? null, next.active?.id ?? null);
      // An edit queued behind the merged write remains pending for a follow-up.
      t.mock.timers.tick(0); await flush();
      assert.equal(f.remote().active?.id ?? null, next.active?.id ?? null);
      assert.deepEqual(f.remote(), f.local());
      assert.equal(f.intent(), null);
    });
  }
}

// Postgres jsonb stores object keys shortest-first, then bytewise, so the RPC
// echoes the exact state it accepted with its keys reordered.
function jsonbOrder(value) {
  if (Array.isArray(value)) return value.map(jsonbOrder);
  if (!value || typeof value !== 'object') return value;
  const keys = Object.keys(value).sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
  return Object.fromEntries(keys.map(key => [key, jsonbOrder(value[key])]));
}

test('a server that reorders keys does not trigger an endless re-sync loop', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const base = { id: 'journey-1', title: 'Test', subtitle: 'Test', createdAt: 1,
    days: [{ index: 0, bookId: 'john', chapter: 1, verseStart: 1, verseEnd: 3, completed: false, readDone: ['john:1:1-3'] }] };
  // The real trigger: the difference sits in a COMPLETED journey, where the
  // merge keeps the device's key order rather than the server's.
  const done = { ...structuredClone(base), completedAt: 50 };
  let local = { version: 1, active: null, history: [done], updatedAt: 100 };
  let remote = jsonbOrder({ version: 1, active: null, history: [{ ...structuredClone(done), days: [{ ...done.days[0], reflection: 'Remote' }] }], updatedAt: 100 });
  let intent = { kind: 'upsert', revision: 100 };
  let rpcCalls = 0;
  const storage = {
    getItem: async key => key.includes('sync') ? (intent ? JSON.stringify(intent) : null) : JSON.stringify(local),
    multiSet: async pairs => { for (const [key, value] of pairs) {
      if (key.includes('sync')) intent = JSON.parse(value); else local = JSON.parse(value);
    } },
    setItem: async (_key, value) => { local = JSON.parse(value); },
    removeItem: async () => { intent = null; },
  };
  const h = createHarness({
    '@react-native-async-storage/async-storage': storage,
    '@/lib/localDataScope': { isActiveLocalDataUser: () => true, scopedUserStorageKey: key => key },
    '@/lib/localDataStore': {
      JOURNEY_STORAGE_KEY: 'journey', normalizeJourneyState: s => s, notifyLocalData() {},
      readJourneyData: async () => structuredClone(local),
    },
    '@/lib/supabase': { supabase: {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { state: structuredClone(remote) }, error: null }) }) }) }),
      rpc: async (_name, { p_state }) => {
        rpcCalls += 1;
        if (p_state.updatedAt >= remote.updatedAt) remote = jsonbOrder(p_state);
        return { data: structuredClone(remote), error: null };
      },
    } },
    '@/lib/userDataSyncHelpers': { retryDelayMs: () => 10000 },
  });
  const sync = h.load('lib/journeySync.ts');
  t.after(() => sync.prepareJourneySyncForScope());

  await sync.reconcileJourney('account-a');
  for (let i = 0; i < 20; i++) { t.mock.timers.tick(0); await flush(); }
  assert.ok(rpcCalls <= 1, `expected at most 1 upload, got ${rpcCalls}`);
  assert.equal(intent, null, 'the sync settles');
});
