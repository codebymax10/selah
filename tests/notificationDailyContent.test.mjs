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
