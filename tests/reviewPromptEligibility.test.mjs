import assert from 'node:assert/strict';
import test from 'node:test';

import {
  REVIEW_MIN_SEALED_DAYS,
  REVIEW_COOLDOWN_MS,
  countSealedDays,
  shouldAskForReview,
} from '../lib/reviewPromptEligibility.ts';

// The store-review ask rides the journey-day seal: only readers with real
// investment (3+ sealed days) get it, never twice inside the cooldown, and
// never on the same seal that would surface the notification pre-prime —
// two system asks stacked on one celebration reads as begging.

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function eligible(overrides = {}) {
  return {
    sealedDayCount: REVIEW_MIN_SEALED_DAYS,
    lastAskedAt: null,
    now: NOW,
    notificationPrimePending: false,
    ...overrides,
  };
}

test('asks once a reader has sealed 3 days and was never asked', () => {
  assert.equal(shouldAskForReview(eligible()), true);
});

test('never asks below the investment floor', () => {
  for (const sealedDayCount of [0, 1, 2]) {
    assert.equal(shouldAskForReview(eligible({ sealedDayCount })), false);
  }
});

test('stays quiet inside the 90-day cooldown', () => {
  assert.equal(
    shouldAskForReview(eligible({ lastAskedAt: NOW - 30 * DAY })),
    false,
  );
});

test('asks again once the cooldown has fully elapsed', () => {
  assert.equal(
    shouldAskForReview(eligible({ lastAskedAt: NOW - REVIEW_COOLDOWN_MS })),
    true,
  );
  assert.equal(
    shouldAskForReview(eligible({ lastAskedAt: NOW - REVIEW_COOLDOWN_MS + 1 })),
    false,
  );
});

test('yields to a pending notification pre-prime', () => {
  assert.equal(
    shouldAskForReview(eligible({ notificationPrimePending: true })),
    false,
  );
});

test('countSealedDays sums completed days across active and history', () => {
  const state = {
    active: { days: [{ completed: true }, { completed: false }, { completed: true }] },
    history: [
      { days: [{ completed: true }, { completed: true }] },
      { days: [{ completed: false }] },
    ],
  };
  assert.equal(countSealedDays(state), 4);
});

test('countSealedDays handles no active journey', () => {
  assert.equal(countSealedDays({ active: null, history: [] }), 0);
});
