import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from './helpers/hookHarness.mjs';
import { readingMinutes } from '../lib/journey/readingTime.ts';

globalThis.__DEV__ = false;

const store = () => createHarness().load('lib/notifications/readLaterStore.ts');
const at = (h, m = 0) => new Date(2026, 10, 14, h, m);
const day = (over = {}) => ({ index: 0, theme: 'Don’t Tell Anyone', hook: 'A hook', bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1, completed: false, ...over });
const journey = (days = [day()]) => ({ id: 'j1', days });

test('reading time: Mark 1 is about six minutes; longer chapters take longer; unknown books get none', () => {
  assert.equal(readingMinutes(day()), 6);
  assert.ok(readingMinutes(day({ chapter: 14 })) > readingMinutes(day()));
  assert.equal(readingMinutes(day({ bookId: 'genesis' })), null);
  assert.equal(readingMinutes(day({ bookId: 'genesis', verseStart: 1, verseEnd: 10 })), 2);
});

test('remind later: 8pm before 7pm, 90 minutes in the evening, 9am tomorrow late at night', () => {
  const { readLaterTarget } = store();
  const morning = readLaterTarget(at(10));
  assert.equal(morning.when, 'tonight');
  assert.equal(morning.at.getHours(), 20);
  const evening = readLaterTarget(at(20));
  assert.equal(evening.when, 'tonight');
  assert.equal(evening.at.getTime() - at(20).getTime(), 90 * 60_000);
  const late = readLaterTarget(at(22));
  assert.equal(late.when, 'tomorrow');
  assert.equal(late.at.getDate(), 15);
  assert.equal(late.at.getHours(), 9);
});

test('the reminder opens Day 1 and is dropped once the day is read, the plan changes, or the time passed', () => {
  const { readLaterContent } = store();
  const saved = { journeyId: 'j1', dayIndex: 0, at: at(20).getTime() };
  const content = readLaterContent(saved, journey(), at(10));
  assert.equal(content.route, '/journey/0');
  assert.equal(content.title, 'Your first reading is waiting');
  assert.match(content.body, /about 6 min/);
  assert.equal(readLaterContent(saved, journey([day({ completed: true })]), at(10)), null);
  assert.equal(readLaterContent(saved, { ...journey(), id: 'other' }, at(10)), null);
  assert.equal(readLaterContent(saved, journey(), at(21)), null);
  assert.equal(readLaterContent(null, journey(), at(10)), null);
});

test('onboarding reveal says the answers back in one line, then what Selah will do in another', async () => {
  const { revealParagraphs } = await import('../lib/onboardingReveal.ts');
  const text = ps => ps.map(p => p.map(s => s.text).join(''));
  assert.deepEqual(text(revealParagraphs({ reason: 'habit', experience: 'some', needs: ['explanations', 'reading_path', 'consistency'] })), [
    'You’ve read a little before and want to build a daily habit.',
    'So Selah will explain each chapter simply, give you one short reading a day and nudge you to keep going.',
  ]);
  assert.deepEqual(text(revealParagraphs({ reason: 'other', customReason: 'peace', experience: 'new', needs: ['other'], customNeed: 'my anxiety' })), [
    'You’re just starting out and came here for “peace”.',
    'So Selah will keep that in mind.',
  ]);
  const ems = revealParagraphs({ reason: 'understand', experience: 'regularly', needs: ['answers'] }).flat().filter(s => s.em).map(s => s.text);
  assert.deepEqual(ems, ['You know the basics', 'understand the Bible']);
});
