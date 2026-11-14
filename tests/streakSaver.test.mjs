import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/aliasHooks.mjs';
const { streakSaver } = await import('../lib/notifications/streakSaver.ts');

const at = (day, h, m = 0) => new Date(2026, 10, day, h, m);
const set = (...d) => new Set(d.map(n => `2026-11-${String(n).padStart(2, '0')}`));
const journey = { id: 'j', days: [{ index: 0, theme: 'Day one', hook: 'A hook', bookId: 'mark', chapter: 1, verseStart: 1, completed: false }] };

test('an unread day with a streak gets an 8:30pm reminder that opens today’s reading', () => {
  const s = streakSaver({ readDays: set(17, 18, 19), journey, now: at(20, 9) });
  assert.equal(s.at.getHours(), 20);
  assert.equal(s.at.getMinutes(), 30);
  assert.equal(s.at.getDate(), 20);
  assert.equal(s.content.title, 'Keep your 3-day streak');
  assert.equal(s.content.route, '/journey/0');
  assert.match(s.content.body, /about 6 min/);
});

test('it says the streak ends tonight once this week’s rest day is used', () => {
  const s = streakSaver({ readDays: set(15, 17, 18, 19), journey, now: at(20, 9) });
  assert.equal(s.content.title, 'Your 4-day streak ends tonight');
});

test('a day already read moves the reminder to tomorrow evening', () => {
  const s = streakSaver({ readDays: set(19, 20), journey, now: at(20, 9) });
  assert.equal(s.at.getDate(), 21);
  assert.equal(s.content.title, 'Keep your 2-day streak');
});

test('no streak, or too late tonight, means no reminder', () => {
  assert.equal(streakSaver({ readDays: set(), journey, now: at(20, 9) }), null);
  assert.equal(streakSaver({ readDays: set(19), journey, now: at(20, 20, 20) }), null);
});
