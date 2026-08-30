import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveLaunchScheme } from '../lib/launchScheme.ts';

test('light-locked launches (onboarding, sign-in) are always light', () => {
  assert.equal(resolveLaunchScheme(true, 'dark', 'dark'), 'light');
  assert.equal(resolveLaunchScheme(true, 'system', 'dark'), 'light');
});

test('an explicit choice wins once the lock is lifted', () => {
  assert.equal(resolveLaunchScheme(false, 'dark', 'light'), 'dark');
  assert.equal(resolveLaunchScheme(false, 'light', 'dark'), 'light');
});

test("'Match system' follows the phone's scheme captured at boot", () => {
  assert.equal(resolveLaunchScheme(false, 'system', 'dark'), 'dark');
  assert.equal(resolveLaunchScheme(false, 'system', 'light'), 'light');
});
