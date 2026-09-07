import assert from 'node:assert/strict';
import test from 'node:test';

import {
  claimOAuthCallbackForRecovery,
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

test('a callback that arrives after the operation stopped waiting is exchanged by the route once', () => {
  const redirectTo = 'bibleapp://auth/callback';
  const url = `${redirectTo}?code=late-delivery`;
  const waiting = waitForOAuthCallback(redirectTo);
  // The operation's 1.5s late-redirect window closed: it cancelled and returned "cancelled".
  waiting.cancel();
  assert.equal(deliverOAuthCallback(url), false);
  // The route must not drop the code on the floor — it claims it for its own exchange.
  assert.equal(claimOAuthCallbackForRecovery(url), true);
  assert.equal(wasOAuthCallbackHandled(url), true);
  // ...and never twice.
  assert.equal(claimOAuthCallbackForRecovery(url), false);
});

test('recovery never steals a callback a live operation is still waiting for', () => {
  const redirectTo = 'bibleapp://auth/callback';
  const url = `${redirectTo}?code=still-live`;
  const waiting = waitForOAuthCallback(redirectTo);
  assert.equal(claimOAuthCallbackForRecovery(url), false);
  assert.equal(deliverOAuthCallback(url), true);
  return waiting.promise;
});
