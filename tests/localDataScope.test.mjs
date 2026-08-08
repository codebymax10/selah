import assert from 'node:assert/strict';
import test from 'node:test';

import {
  localDataScopeName,
  localDataUserId,
  PENDING_LOCAL_DATA_SCOPE,
  hasPermanentAccount,
  resolveOnboardingCompleted,
  scopedLocalDataKey,
  shouldTransferPendingData,
} from '../lib/localDataScopeCore.ts';

test('different identities cannot address the same persisted key', () => {
  const first = scopedLocalDataKey('selah_journey_v1', localDataScopeName('user-a'));
  const second = scopedLocalDataKey('selah_journey_v1', localDataScopeName('user-b'));
  const signedOut = scopedLocalDataKey('selah_journey_v1', PENDING_LOCAL_DATA_SCOPE);

  assert.notEqual(first, second);
  assert.notEqual(first, signedOut);
  assert.notEqual(second, signedOut);
});

test('scope names round-trip user ids without exposing pending as a user', () => {
  assert.equal(localDataUserId(localDataScopeName('abc-123')), 'abc-123');
  assert.equal(localDataUserId(PENDING_LOCAL_DATA_SCOPE), null);
});

test('pending onboarding data transfers once only into an empty authenticated scope', () => {
  assert.equal(
    shouldTransferPendingData(PENDING_LOCAL_DATA_SCOPE, 'user-a', false),
    true,
  );
  assert.equal(
    shouldTransferPendingData(PENDING_LOCAL_DATA_SCOPE, 'user-a', true),
    false,
  );
  assert.equal(
    shouldTransferPendingData(localDataScopeName('user-a'), 'user-b', false),
    false,
  );
  assert.equal(
    shouldTransferPendingData(PENDING_LOCAL_DATA_SCOPE, null, false),
    false,
  );
});

test('a profile staged for OAuth does not complete the routing gate early', () => {
  assert.equal(resolveOnboardingCompleted(false, true, true, false), false);
  assert.equal(resolveOnboardingCompleted(true, true, true, false), false);
  assert.equal(resolveOnboardingCompleted(true, true, false, false), true);
  assert.equal(resolveOnboardingCompleted(false, true, false, false), true);
  assert.equal(resolveOnboardingCompleted(false, false, false, false), false);
});

test('an authenticated OAuth return completes a staged onboarding after app recreation', () => {
  assert.equal(resolveOnboardingCompleted(false, true, true, true), true);
  assert.equal(resolveOnboardingCompleted(false, false, true, true), false);
});

// The boot-minted anonymous session exists before onboarding renders, so a
// session alone no longer proves the provider succeeded. A failed account
// upgrade must leave the reader on onboarding rather than silently admitting
// them as a guest with their staged profile marked complete.
test('only a permanent account can complete a staged onboarding', () => {
  const guest = { id: 'guest', is_anonymous: true };
  const account = { id: 'real', is_anonymous: false };

  assert.equal(hasPermanentAccount(guest), false);
  assert.equal(hasPermanentAccount(account), true);
  assert.equal(hasPermanentAccount(null), false);

  // Google sign-in failed: the guest session is restored, so the gate must not
  // hand the staged profile to the tabs.
  assert.equal(resolveOnboardingCompleted(false, true, true, hasPermanentAccount(guest)), false);
  // The same staged profile completes once a real account exists.
  assert.equal(resolveOnboardingCompleted(false, true, true, hasPermanentAccount(account)), true);
});
