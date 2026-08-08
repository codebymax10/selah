import assert from 'node:assert/strict';
import test from 'node:test';

import { oauthProviderQueryParams } from '../lib/oauthOptions.ts';

// Google silently re-uses the one account already signed in to the shared
// Safari cookie jar (iOS ASWebAuthenticationSession) unless we force the
// chooser. This is the exact bug being fixed — guard it.
test('google forces the account chooser', () => {
  assert.deepEqual(oauthProviderQueryParams('google'), { prompt: 'select_account' });
});

// Apple's web flow has no select_account prompt, so we must not append one.
test('apple sends no extra query params', () => {
  assert.equal(oauthProviderQueryParams('apple'), undefined);
});
