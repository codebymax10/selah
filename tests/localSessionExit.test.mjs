import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { createExitAwareAuthFetch, createLocalAuthStorage, exitLocalSession } from '../lib/localSessionExit.ts';
import { deferred, flush } from './helpers/hookHarness.mjs';

const session = {
  access_token: 'fixture-token', refresh_token: 'fixture-refresh', expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user: { id: 'fixture-user' },
};
function setup(fetch) {
  const key = 'fixture-auth';
  const disk = new Map([[key, JSON.stringify(session)], [`${key}-code-verifier`, 'fixture']]);
  const storage = createLocalAuthStorage({
    getItem: async k => disk.get(k) ?? null,
    setItem: async (k, value) => { disk.set(k, value); },
    removeItem: async k => { disk.delete(k); },
  });
  const client = createClient('https://example.invalid', 'fixture-key', {
    auth: { storageKey: key, storage, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch },
  });
  return { key, disk, storage, auth: client.auth };
}

test('the actual Supabase offline failure is followed by a reliable local exit and SIGNED_OUT event', async t => {
  t.mock.method(console, 'error', () => {}); // SDK logs the deliberately simulated offline fetch.
  let networkCalls = 0;
  const { auth, storage, key, disk } = setup(async () => {
    networkCalls += 1;
    throw new TypeError('Simulated offline connection');
  });
  await auth.getSession();
  const { error } = await auth.signOut({ scope: 'local' });
  assert.ok(error);
  assert.ok((await auth.getSession()).data.session, 'the SDK alone retains credentials offline');
  const events = [];
  const { data } = auth.onAuthStateChange(event => { events.push(event); });
  await exitLocalSession(auth, storage, key);
  assert.equal((await auth.getSession()).data.session, null);
  assert.equal(disk.size, 0);
  assert.ok(events.includes('SIGNED_OUT'));
  assert.ok(networkCalls >= 1);
  data.subscription.unsubscribe();
  await auth.stopAutoRefresh();
});

test('an unreachable revocation response never delays local sign-out', async () => {
  const never = deferred();
  const { auth, storage, key } = setup(() => never.promise);
  await auth.getSession();
  await exitLocalSession(auth, storage, key);
  assert.equal((await auth.getSession()).data.session, null);
  never.resolve(new Response('{}', { status: 200 }));
  await auth.stopAutoRefresh();
});

test('local exit preserves the foreground token-refresh schedule for the next login', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  let refreshes = 0;
  const { auth, storage, key } = setup(async url => {
    if (String(url).includes('/token')) refreshes += 1;
    return new Response(JSON.stringify(session), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  await auth.getSession();
  await auth.startAutoRefresh();
  try {
    await exitLocalSession(auth, storage, key);
    // A subsequent login persists credentials without any AppState transition.
    await storage.setItem(key, JSON.stringify({ ...session, expires_at: Math.floor(Date.now() / 1000) + 10 }));
    t.mock.timers.tick(30_000);
    await flush();
    assert.ok(refreshes > 0, 'the next session must refresh while the app stays foregrounded');
  } finally {
    await auth.stopAutoRefresh();
  }
});

test('a token refresh already in flight cannot restore a purged session', async () => {
  const response = deferred();
  const { auth, storage, key, disk } = setup(url => String(url).includes('/token')
    ? response.promise : Promise.resolve(new Response('{}', { status: 200 })));
  await auth.getSession();
  const refreshing = auth.refreshSession();
  await flush();
  const exiting = exitLocalSession(auth, storage, key);
  await flush();
  response.resolve(new Response(JSON.stringify({ ...session, access_token: 'refreshed-token' }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  await refreshing;
  await exiting;
  assert.equal((await auth.getSession()).data.session, null);
  assert.equal(disk.size, 0);
  // New sign-ins can persist after the exit completes.
  await storage.setItem(key, JSON.stringify(session));
  assert.ok(disk.has(key));
  await storage.removeItem(key);
  await auth.stopAutoRefresh();
});

test('local sign-out cancels a stalled refresh and releases the SDK session lock', async () => {
  const never = deferred();
  const requests = createExitAwareAuthFetch(url => String(url).includes('/token')
    ? never.promise : Promise.resolve(new Response('{}', { status: 200 })));
  const { auth, storage, key, disk } = setup(requests.fetch);
  await auth.getSession();
  const refreshing = auth.refreshSession();
  await flush();
  await exitLocalSession(auth, storage, key, requests.cancelPendingRefreshes);
  const result = await refreshing;
  assert.ok(result.error, 'the refresh must settle without its network response');
  assert.equal((await auth.getSession()).data.session, null);
  assert.equal(disk.size, 0);
  await auth.stopAutoRefresh();
});

test('refresh cancellation leaves ordinary requests and later refreshes operational', async () => {
  const ordinary = deferred();
  const requests = createExitAwareAuthFetch(url => String(url).includes('/token')
    ? Promise.resolve(new Response(JSON.stringify(session), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    : ordinary.promise);
  const pending = requests.fetch('https://example.invalid/rest/v1/notes');
  requests.cancelPendingRefreshes();
  ordinary.resolve(new Response('saved', { status: 200 }));
  assert.equal(await (await pending).text(), 'saved');
  const { auth } = setup(requests.fetch);
  await auth.getSession();
  const result = await auth.refreshSession();
  assert.equal(result.error, null);
  assert.equal(result.data.session.access_token, session.access_token);
  await auth.stopAutoRefresh();
});
