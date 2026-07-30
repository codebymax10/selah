import assert from 'node:assert/strict';
import test from 'node:test';

import { flooredTopInset } from '../lib/safeInsets.ts';

test('android: floors a zero reported inset to the status bar height', () => {
  assert.equal(flooredTopInset(0, 28, true), 28);
});

test('android: keeps the reported inset when it is the larger value', () => {
  assert.equal(flooredTopInset(36, 28, true), 36);
});

test('android: missing status bar height falls back to the reported inset', () => {
  assert.equal(flooredTopInset(24, undefined, true), 24);
});

test('ios: always uses the reported inset', () => {
  assert.equal(flooredTopInset(0, 20, false), 0);
  assert.equal(flooredTopInset(59, undefined, false), 59);
});
