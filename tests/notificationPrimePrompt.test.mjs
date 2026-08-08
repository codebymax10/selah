import assert from 'node:assert/strict';
import test from 'node:test';

import {
  hasNewNotificationValueMoment,
  shouldOfferNotificationPrime,
} from '../lib/notifications/primePromptEligibility.ts';

test('synced history does not count as a new value moment on mount', () => {
  const synced = { highlights: 4, completedJourneyDays: 2 };
  assert.equal(hasNewNotificationValueMoment(synced, synced), false);
});

test('saving a highlight or completing a day creates a new value moment', () => {
  const before = { highlights: 4, completedJourneyDays: 2 };
  assert.equal(
    hasNewNotificationValueMoment(before, { highlights: 5, completedJourneyDays: 2 }),
    true,
  );
  assert.equal(
    hasNewNotificationValueMoment(before, { highlights: 4, completedJourneyDays: 3 }),
    true,
  );
});

test('an eligible returning reader is not interrupted during sign-in', () => {
  assert.equal(shouldOfferNotificationPrime({
    preference: 'off',
    hasInvested: true,
    homeFocused: true,
    homeEngaged: false,
    newValueMoment: false,
    hasSeen: false,
  }), false);
});

test('an eligible returning reader can be invited after engaging with Home', () => {
  assert.equal(shouldOfferNotificationPrime({
    preference: 'off',
    hasInvested: true,
    homeFocused: true,
    homeEngaged: true,
    newValueMoment: false,
    hasSeen: false,
  }), true);
});

test('a fresh value moment waits until Home is focused and never repeats', () => {
  const eligible = {
    preference: 'off',
    hasInvested: true,
    homeEngaged: false,
    newValueMoment: true,
  };

  assert.equal(shouldOfferNotificationPrime({
    ...eligible,
    homeFocused: false,
    hasSeen: false,
  }), false);
  assert.equal(shouldOfferNotificationPrime({
    ...eligible,
    homeFocused: true,
    hasSeen: true,
  }), false);
});
