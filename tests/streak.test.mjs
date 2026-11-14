import assert from 'node:assert/strict';
import test from 'node:test';
import { computeStreak, readingDayKeys, streakAfterReadingToday, READING_STREAK_SINCE } from '../lib/streak.ts';

const set = (...days) => new Set(days);
const T = '2026-11-20';

test('a run of read days ending today or yesterday is the streak', () => {
  assert.equal(computeStreak(set('2026-11-18', '2026-11-19', T), T).current, 3);
  const s = computeStreak(set('2026-11-18', '2026-11-19'), T);
  assert.equal(s.current, 2);
  assert.equal(s.readToday, false);
  assert.equal(s.restAvailableToday, true);
});

test('one missed day a week is a rest day: it keeps the streak but does not add', () => {
  const s = computeStreak(set('2026-11-16', '2026-11-17', '2026-11-19', T), T);
  assert.equal(s.current, 4);
  assert.ok(s.restDays.has('2026-11-18'));
});

test('a second missed day in the same week breaks the streak', () => {
  // gaps on the 15th and the 18th: only the newer one is covered
  const s = computeStreak(set('2026-11-14', '2026-11-16', '2026-11-17', '2026-11-19', T), T);
  assert.equal(s.current, 4);
});

test('two missed days in a row always break it', () => {
  assert.equal(computeStreak(set('2026-11-15', '2026-11-16', '2026-11-17', T), T).current, 1);
});

test('yesterday missed is held by a rest day until today ends, and only once a week', () => {
  const held = computeStreak(set('2026-11-16', '2026-11-17', '2026-11-18'), T);
  assert.equal(held.current, 3);
  assert.equal(held.restAvailableToday, false);
  const used = computeStreak(set('2026-11-14', '2026-11-16', '2026-11-17', '2026-11-18'), T);
  assert.equal(used.current, 3, 'yesterday (the newest gap) gets the rest day, so the run stops at the gap on the 15th');
  assert.equal(computeStreak(set('2026-11-12', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18'), T).current, 5);
});

test('reading today adds one; longest and total are kept', () => {
  const days = set('2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-19');
  assert.equal(streakAfterReadingToday(days, T), 2);
  const s = computeStreak(days, T);
  assert.equal(s.longest, 4);
  assert.equal(s.total, 5);
});

test('reading days come from sealed journey days and road stops; old opens count only before the switch', () => {
  const at = (key, h = 9) => new Date(`${key}T${String(h).padStart(2, '0')}:00:00`).getTime();
  const days = readingDayKeys({
    journeys: [{ days: [{ completed: true, completedAt: at('2026-11-18') }, { completed: false }] }, null],
    stopsDone: { 'mark:1:quiz': at('2026-11-19', 21) },
    openedDays: ['2026-11-10', READING_STREAK_SINCE, '2026-11-20'],
  });
  assert.deepEqual([...days].sort(), ['2026-11-10', '2026-11-18', '2026-11-19']);
});
