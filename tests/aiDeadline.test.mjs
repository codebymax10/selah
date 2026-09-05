import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, flush } from './helpers/hookHarness.mjs';

for (const operation of ['bible_ask', 'bible_search', 'bible_explain', 'quick_prayer', 'quick_devotional', 'journey_generate']) {
  test(`${operation} accepts a successful response after the server's third 30-second attempt`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let aborted = false;
    const h = createHarness({
      'expo-crypto': { randomUUID: () => 'same-request' },
      '@/lib/analytics': { track: () => {} },
      '@/lib/accountUpsell': { showAccountUpsell: () => { throw new Error('permanent account upsell'); } },
      '@/lib/supabase': { supabase: {
        auth: { getSession: async () => ({ data: { session: { access_token: 'fixture', user: { id: 'account', is_anonymous: false } } } }) },
        functions: { invoke: (_name, { signal, headers }) => new Promise(resolve => {
          assert.equal(headers['X-Selah-Request-Id'], 'same-request');
          signal.addEventListener('abort', () => { aborted = true; resolve({ error: new Error('aborted') }); });
          setTimeout(() => resolve({ data: { content: 'Third attempt success' }, error: null }), 91_000);
        }) },
      } },
    });
    const { callOpenRouterProxy } = h.load('lib/openRouterProxy.ts');
    const request = callOpenRouterProxy(operation, {}, 'Failed');
    await flush();
    t.mock.timers.tick(91_000);
    assert.equal(await request, 'Third attempt success');
    assert.equal(aborted, false);
  });
}

test('a late guest-limit error cannot show an account-creation prompt after upgrading', async () => {
  const { deferred } = await import('./helpers/hookHarness.mjs');
  const response = deferred();
  let upsells = 0;
  const h = createHarness({
    'expo-crypto': { randomUUID: () => 'guest-request' },
    '@/lib/analytics': { track() {} },
    '@/lib/accountUpsell': { showAccountUpsell() { upsells += 1; } },
    '@/lib/supabase': { supabase: {
      auth: { getSession: async () => ({ data: { session: { access_token: 'fixture', user: { id: 'guest', is_anonymous: true } } } }) },
      functions: { invoke: () => response.promise },
    } },
  });
  const cache = h.load('lib/guestQuotaCache.ts');
  cache.setGuestUsageIdentity('guest');
  const { callOpenRouterProxy, GuestLimitError } = h.load('lib/openRouterProxy.ts');
  const request = callOpenRouterProxy('quick_prayer', {}, 'Failed');
  await flush();
  cache.clearGuestUsageCache();
  response.resolve({ data: null, error: {
    name: 'FunctionsHttpError',
    context: new Response(JSON.stringify({ code: 'GUEST_LIMIT', feature: 'extra' }), { status: 403 }),
  } });
  await assert.rejects(request, GuestLimitError);
  assert.equal(upsells, 0);
  assert.equal(cache.guestFeatureExhausted('extra'), false);
});
