import assert from 'node:assert/strict';
import test from 'node:test';

import { canDeliverNotificationRoute, routeRedirectTarget } from '../lib/routeGate.ts';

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

test('a notification deep link waits for the settled gate', () => {
  const landed = { onboarded: true, authed: true, firstReadingPending: false };
  // Cold start from a tap: no segments yet (the Stack is not mounted, or the
  // gate is about to replace the initial route with /(tabs)).
  assert.equal(canDeliverNotificationRoute({ seg0: undefined, ...landed }), false);
  // Landed in the tabs: safe to push the journey day.
  assert.equal(canDeliverNotificationRoute({ seg0: '(tabs)', ...landed }), true);
  // The gate is about to move the reader to first-reading: not settled.
  assert.equal(canDeliverNotificationRoute({ seg0: '(tabs)', ...landed, firstReadingPending: true }), false);
  // A reader the gate keeps on onboarding/sign-in is "settled" too (the tap is
  // then dropped by the caller rather than fought over).
  assert.equal(canDeliverNotificationRoute({ seg0: 'onboarding', onboarded: false, authed: false, firstReadingPending: false }), true);
});
