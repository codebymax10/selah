import assert from 'node:assert/strict';
import test from 'node:test';

import { routeRedirectTarget } from '../lib/routeGate.ts';

test('OAuth callback remains mounted until it consumes the provider code', () => {
  assert.equal(routeRedirectTarget('auth', false, false), null);
  assert.equal(routeRedirectTarget('auth', true, false), null);
  assert.equal(routeRedirectTarget('auth', true, true), null);
});

test('the normal onboarding, sign-in, and app routing rules remain intact', () => {
  assert.equal(routeRedirectTarget(undefined, false, false), '/onboarding');
  assert.equal(routeRedirectTarget(undefined, true, false), '/(auth)/sign-in');
  assert.equal(routeRedirectTarget('onboarding', true, true), '/(tabs)');
  assert.equal(routeRedirectTarget('(tabs)', true, true), null);
});
