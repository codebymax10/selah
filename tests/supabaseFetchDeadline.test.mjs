import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness, flush } from './helpers/hookHarness.mjs';

// A request that never answers (captive portal, dead socket) until aborted.
function stalledFetch(calls) {
  return (input, init) => {
    calls.push(String(input));
    return new Promise((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
    });
  };
}

function loadClientFetch(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const env = { url: process.env.EXPO_PUBLIC_SUPABASE_URL, key: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY };
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://project.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  const realFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
    process.env.EXPO_PUBLIC_SUPABASE_URL = env.url;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = env.key;
  });
  let options;
  const h = createHarness({
    'react-native-url-polyfill/auto': {},
    'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } },
    '@supabase/supabase-js': { createClient: (_url, _key, opts) => { options = opts; return { auth: {} }; } },
  });
  h.load('lib/supabase.ts');
  return options.global.fetch;
}

test('a stalled Supabase REST or auth request gives up after 20 seconds', async t => {
  const fetch = loadClientFetch(t);
  const calls = [];
  globalThis.fetch = stalledFetch(calls);
  let outcome = 'pending';
  fetch('https://project.supabase.co/rest/v1/journeys?select=*', {})
    .then(() => { outcome = 'resolved'; }, error => { outcome = error.name; });
  await flush();
  t.mock.timers.tick(19_999);
  await flush();
  assert.equal(outcome, 'pending');
  t.mock.timers.tick(1);
  await flush();
  assert.equal(outcome, 'AbortError');
  assert.equal(calls.length, 1);
});

test('edge-function calls keep their own (longer) deadline', async t => {
  const fetch = loadClientFetch(t);
  const calls = [];
  globalThis.fetch = stalledFetch(calls);
  let outcome = 'pending';
  fetch('https://project.supabase.co/functions/v1/openrouter-chat', {})
    .then(() => { outcome = 'resolved'; }, error => { outcome = error.name; });
  await flush();
  t.mock.timers.tick(60_000);
  await flush();
  assert.equal(outcome, 'pending');
});

test("the caller's own cancel still aborts the request", async t => {
  const fetch = loadClientFetch(t);
  globalThis.fetch = stalledFetch([]);
  const controller = new AbortController();
  let outcome = 'pending';
  fetch('https://project.supabase.co/auth/v1/user', { signal: controller.signal })
    .then(() => { outcome = 'resolved'; }, error => { outcome = error.name; });
  await flush();
  controller.abort();
  await flush();
  assert.equal(outcome, 'AbortError');
});
