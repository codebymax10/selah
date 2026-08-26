import assert from 'node:assert/strict';
import test from 'node:test';

import {
  STARTER_VERSES,
  applyStarterTexts,
  buildNotificationContent,
} from '../lib/notifications/dailyContent.ts';

// The curated ("starter") notification tier bakes its verse text at scheduling
// time. The scheduler resolves each starter's wording in the reader's current
// translation and passes the results in; anything it couldn't resolve keeps the
// bundled KJV so a curated ping never goes blank.

test('applyStarterTexts swaps in translated wording and keeps KJV where a verse is missing', () => {
  const starters = applyStarterTexts({
    prayer: 'Don’t worry about anything; instead, pray about everything.',
  });
  assert.equal(
    starters.prayer.verseText,
    'Don’t worry about anything; instead, pray about everything.',
  );
  // Reference identity is untouched — only the wording changes.
  assert.equal(starters.prayer.bookId, 'philippians');
  assert.equal(starters.prayer.chapter, 4);
  assert.equal(starters.prayer.verse, 6);
  // Unresolved verses keep their bundled KJV text.
  assert.equal(starters.answers.verseText, STARTER_VERSES.answers.verseText);
});

test('applyStarterTexts treats blank resolved text as unresolved', () => {
  const starters = applyStarterTexts({ prayer: '   ' });
  assert.equal(starters.prayer.verseText, STARTER_VERSES.prayer.verseText);
});

test('curated notification body carries the provided translation wording', () => {
  const content = buildNotificationContent({
    journey: null,
    highlights: [],
    firstNeed: 'prayer',
    dayOffset: 0,
    today: new Date(2026, 6, 23),
    allowJourney: true,
    starters: applyStarterTexts({
      prayer: 'Don’t worry about anything; instead, pray about everything.',
    }),
  });
  assert.equal(content.kind, 'verse');
  assert.ok(content.body.includes('Don’t worry about anything'));
  assert.ok(content.body.includes('Philippians 4:6'));
});

// The journey tier: an on-track day whose plan carries a hook leads with it (the
// open loop planted at last night's seal), while older plans without hooks keep
// the theme-and-reference body.
function journeyWithDays(days) {
  return {
    id: 'j1',
    title: 'Who Is Jesus?',
    subtitle: '',
    createdAt: 0,
    translation: 'kjv',
    basis: { reason: 'understand', experience: 'new', needs: ['reading_path'] },
    days: days.map((d, index) => ({
      index,
      theme: d.theme,
      ...(d.hook ? { hook: d.hook } : {}),
      bookId: 'john',
      bookName: 'John',
      chapter: 1,
      verseStart: 1,
      verseEnd: 14,
      completed: d.completed ?? false,
    })),
  };
}

test('journey notification body leads with the day hook when present', () => {
  const content = buildNotificationContent({
    journey: journeyWithDays([
      { theme: 'The Word became flesh', completed: true },
      { theme: 'Good news of great joy', hook: 'Why God told night-shift workers first' },
    ]),
    highlights: [],
    firstNeed: 'prayer',
    dayOffset: 0,
    today: new Date(2026, 6, 23),
    allowJourney: true,
  });
  assert.equal(content.kind, 'journey');
  assert.equal(content.title, 'Day 2 of Who Is Jesus?');
  assert.equal(content.body, 'Why God told night-shift workers first');
});

test('journey notification falls back to theme and reference without a hook', () => {
  const content = buildNotificationContent({
    journey: journeyWithDays([
      { theme: 'The Word became flesh' },
    ]),
    highlights: [],
    firstNeed: 'prayer',
    dayOffset: 0,
    today: new Date(2026, 6, 23),
    allowJourney: true,
  });
  assert.equal(content.kind, 'journey');
  assert.ok(content.body.includes('The Word became flesh'));
  assert.ok(content.body.includes('John 1:1-14'));
});

test('without resolved starters the curated notification still falls back to bundled KJV', () => {
  const content = buildNotificationContent({
    journey: null,
    highlights: [],
    firstNeed: 'prayer',
    dayOffset: 0,
    today: new Date(2026, 6, 23),
    allowJourney: true,
  });
  assert.equal(content.kind, 'verse');
  assert.ok(content.body.includes('Be careful for nothing'));
});
