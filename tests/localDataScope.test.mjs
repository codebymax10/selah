import assert from 'node:assert/strict';
import test from 'node:test';

import {
  localDataScopeName,
  localDataUserId,
  PENDING_LOCAL_DATA_SCOPE,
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
