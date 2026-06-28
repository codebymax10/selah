import assert from 'node:assert/strict';
import test from 'node:test';

import { dayOfYear, isVerseDay, isReturningPing } from '../lib/notifications/cadence.ts';

// The ping a reader in an active journey actually receives is the nearest queued
// one — the rolling window rebuilds on every foreground, so all later slots are
// perpetually deferred. isVerseDay decides, by calendar date, whether that
// morning carries a saved verse instead of the reading plan. It is the lever
// behind the ~80% plan / ~20% verse rhythm, and it is keyed to the DATE (not the
// slot's position in the queue) so a given morning's kind stays stable no matter
// when the window was last rebuilt.

test('roughly one morning in five is a saved-verse day (~20%)', () => {
  let verseDays = 0;
  for (let i = 0; i < 365; i++) {
    if (isVerseDay(new Date(2026, 0, 1 + i))) verseDays++;
  }
  // 365 / 5 = 73 → 20.0% of mornings carry a saved verse.
  assert.equal(verseDays, 73);
});

test('exactly one verse day in any five consecutive mornings', () => {
  for (let start = 0; start < 60; start++) {
    let count = 0;
    for (let k = 0; k < 5; k++) {
      if (isVerseDay(new Date(2026, 0, 1 + start + k))) count++;
    }
    assert.equal(count, 1, `5-day window starting at day ${start}`);
  }
});

test('isVerseDay is deterministic for a given date', () => {
  assert.equal(isVerseDay(new Date(2026, 5, 10)), isVerseDay(new Date(2026, 5, 10)));
});

test('dayOfYear is 1 on Jan 1 and increments by the day', () => {
  assert.equal(dayOfYear(new Date(2026, 0, 1)), 1);
  assert.equal(dayOfYear(new Date(2026, 0, 6)), 6);
});

// A reading-plan ping is the on-track next-day nudge at offset 0–1, but once it
// survives to fire 2+ days out the reader has lapsed, so it becomes a "come back
// and continue" re-engagement nudge instead of repeating the identical day.
test('a ping becomes a returning nudge once it is two or more days out', () => {
  assert.equal(isReturningPing(0), false);
  assert.equal(isReturningPing(1), false);
  assert.equal(isReturningPing(2), true);
  assert.equal(isReturningPing(3), true);
});
