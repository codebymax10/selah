import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred } from './helpers/hookHarness.mjs';

function cacheHarness() {
  const response = deferred();
  const h = createHarness({ '@/lib/supabase': { supabase: {
    from: () => ({ select: () => ({ eq: () => response.promise }) }),
  } } });
  return { cache: h.load('lib/guestQuotaCache.ts'), response };
}

test('a delayed exhausted guest quota prefetch cannot block a permanent account after upgrade', async () => {
  const { cache, response } = cacheHarness();
  cache.setGuestUsageIdentity('guest');
  const request = cache.prefetchGuestUsage('guest');
  const owner = cache.captureGuestUsageOwner('guest');
  cache.clearGuestUsageCache();
  response.resolve({ data: [{ feature: 'ask', count: 3 }], error: null });
  await request;
  cache.bumpGuestUsage('ask', owner);
  cache.markGuestExhausted('ask', owner);
  assert.equal(cache.guestFeatureExhausted('ask'), false);
});

test('a different guest and a later activation of the same guest reject old quota writers', () => {
  const { cache } = cacheHarness();
  cache.setGuestUsageIdentity('a');
  const first = cache.captureGuestUsageOwner('a');
  cache.setGuestUsageIdentity('b');
  cache.primeGuestUsage({ ask: 3 }, first);
  assert.equal(cache.guestFeatureExhausted('ask'), false);
  cache.setGuestUsageIdentity('a');
  cache.markGuestExhausted('ask', first);
  assert.equal(cache.guestFeatureExhausted('ask'), false);
  cache.markGuestExhausted('ask', cache.captureGuestUsageOwner('a'));
  assert.equal(cache.guestFeatureExhausted('ask'), true);
});

test('a late prefetch cannot roll back successful calls for the current guest', async () => {
  const { cache, response } = cacheHarness();
  cache.setGuestUsageIdentity('guest');
  const owner = cache.captureGuestUsageOwner('guest');
  const request = cache.prefetchGuestUsage('guest');
  for (let i = 0; i < 3; i += 1) cache.bumpGuestUsage('ask', owner);
  response.resolve({ data: [{ feature: 'ask', count: 1 }], error: null });
  await request;
  assert.equal(cache.guestFeatureExhausted('ask'), true);
});
