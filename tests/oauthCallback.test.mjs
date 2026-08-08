import assert from 'node:assert/strict';
import test from 'node:test';

import {
  deliverOAuthCallback,
  hasPendingOAuthCallback,
  markOAuthCallbackHandled,
  waitForOAuthCallback,
  wasOAuthCallbackHandled,
} from '../lib/oauthCallback.ts';

test('the callback route hands a live OAuth operation its URL exactly once', async () => {
  const redirectTo = 'bibleapp://auth/callback';
  const url = `${redirectTo}?code=live-operation`;
  const waiting = waitForOAuthCallback(redirectTo);

  assert.equal(hasPendingOAuthCallback(url), true);
  assert.equal(deliverOAuthCallback(url), true);
  assert.equal(await waiting.promise, url);
  assert.equal(hasPendingOAuthCallback(url), false);
  assert.equal(wasOAuthCallbackHandled(url), true);
  assert.equal(deliverOAuthCallback(url), false);
});

test('a callback already claimed by Linking is not exchanged again by the route', () => {
  const url = 'bibleapp://auth/callback?code=linking-listener';
  markOAuthCallbackHandled(url);
  assert.equal(wasOAuthCallbackHandled(url), true);
});
