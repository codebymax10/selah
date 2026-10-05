import assert from 'node:assert/strict';
import test from 'node:test';

import {
  effectiveNotificationPreference,
  enableNotificationsIfPermitted,
} from '../lib/notifications/optIn.ts';

test('enables notifications only after permission is granted', async () => {
  let enabled = false;

  const outcome = await enableNotificationsIfPermitted(
    async () => true,
    (next) => { enabled = next; },
  );

  assert.equal(outcome, 'enabled');
  assert.equal(enabled, true);
});

test('keeps notifications off when permission is denied', async () => {
  let enabled = true;

  const outcome = await enableNotificationsIfPermitted(
    async () => false,
    (next) => { enabled = next; },
  );

  assert.equal(outcome, 'denied');
  assert.equal(enabled, false);
});

test('keeps notifications off when the permission request fails', async () => {
  let enabled = true;

  const outcome = await enableNotificationsIfPermitted(
    async () => { throw new Error('native permission failure'); },
    (next) => { enabled = next; },
  );

  assert.equal(outcome, 'error');
  assert.equal(enabled, false);
});

test('a device without permission treats account reminders as off, without changing them', () => {
  assert.equal(effectiveNotificationPreference('daily', false), 'off');
  assert.equal(effectiveNotificationPreference('daily', true), 'daily');
  assert.equal(effectiveNotificationPreference('daily', null), 'daily');
  assert.equal(effectiveNotificationPreference('off', true), 'off');
  assert.equal(effectiveNotificationPreference('off', false), 'off');
});
