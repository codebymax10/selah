import assert from 'node:assert/strict';
import test from 'node:test';

import { parseWidgetLink, widgetLinks } from '../lib/widgets/widgetLinks.ts';
import {
  buildJourneyCard,
  buildWidgetSnapshot,
  localDateKey,
  WIDGET_VERSE_DAYS,
  WIDGET_VERSE_MAX_CHARS,
} from '../lib/widgets/widgetSnapshot.ts';
import { STARTER_VERSES } from '../lib/notifications/dailyContent.ts';

// ── Deep links ───────────────────────────────────────────────────────────────

test('non-widget URLs pass through untouched (the OAuth callback keeps working)', () => {
  assert.equal(parseWidgetLink('bibleapp://auth/callback?code=abc'), null);
  assert.equal(parseWidgetLink('https://selahbibleapp.net'), null);
  assert.equal(parseWidgetLink('/'), null);
});

test('every link the snapshot builds parses back to its target', () => {
  assert.deepEqual(parseWidgetLink(`${widgetLinks.open()}?src=cross`), { action: 'open', widget: 'cross' });
  assert.deepEqual(parseWidgetLink(`${widgetLinks.home()}?src=journey`), { action: 'home', widget: 'journey' });
  assert.deepEqual(parseWidgetLink(`${widgetLinks.journeyNew()}?src=ring`), { action: 'journey-new', widget: 'ring' });
  assert.deepEqual(parseWidgetLink(`${widgetLinks.journey(3)}&src=journey`), { action: 'journey', day: 3, widget: 'journey' });
  assert.deepEqual(
    parseWidgetLink(`${widgetLinks.verse({ bookId: '1+corinthians', chapter: 13, verse: 4, verseEnd: 7 })}&src=verse`),
    { action: 'verse', bookId: '1+corinthians', chapter: 13, verse: 4, verseEnd: 7, widget: 'verse' },
  );
  assert.deepEqual(
    parseWidgetLink(`${widgetLinks.read('song+of+solomon', 2)}&src=reading`),
    { action: 'read', bookId: 'song+of+solomon', chapter: 2, widget: 'reading' },
  );
});

test('malformed or unknown widget links still just open the app', () => {
  assert.deepEqual(parseWidgetLink('bibleapp://widget/verse?book=nope&chapter=1&verse=1'), { action: 'home', widget: 'unknown' });
  assert.deepEqual(parseWidgetLink('bibleapp://widget/read?book=john&chapter=99'), { action: 'home', widget: 'unknown' });
  assert.deepEqual(parseWidgetLink('bibleapp://widget/journey?day=x'), { action: 'home', widget: 'unknown' });
  assert.deepEqual(parseWidgetLink('bibleapp://widget/something-new?src=future'), { action: 'home', widget: 'future' });
  assert.deepEqual(parseWidgetLink('bibleapp://widget/open?src=%E0%A4%A'), { action: 'open', widget: 'unknown' });
});

// ── Journey card ─────────────────────────────────────────────────────────────

const NOW = new Date(2026, 8, 27, 15, 0);

function journey(days, extra = {}) {
  return {
    id: 'j1',
    title: 'Getting to Know Jesus',
    subtitle: '',
    createdAt: 0,
    translation: 'nlt',
    basis: { reason: 'understand', experience: 'new', needs: ['reading_path'] },
    days: days.map((d, index) => ({
      index,
      theme: d.theme ?? `Day ${index + 1}`,
      ...(d.hook ? { hook: d.hook } : {}),
      bookId: 'john',
      bookName: 'John',
      chapter: index + 1,
      verseStart: 1,
      completed: d.completed ?? false,
      ...(d.completedAt ? { completedAt: d.completedAt } : {}),
    })),
    ...extra,
  };
}

test('an active day mirrors the Home card: plan eyebrow, theme, position, passage', () => {
  const card = buildJourneyCard({
    journey: journey([{ completed: true, completedAt: NOW.getTime() - 3 * 86400000 }, { theme: 'Come and See' }, {}]),
    hasHistory: false,
    suggestion: null,
    now: NOW,
  });
  assert.equal(card.kind, 'active');
  assert.equal(card.eyebrow, 'GETTING TO KNOW JESUS');
  assert.equal(card.title, 'Come and See');
  assert.equal(card.meta, 'DAY 2 OF 3');
  assert.equal(card.reference, 'JOHN 2');
  assert.equal(card.cta, 'Continue reading');
  assert.equal(card.completedDays, 1);
  assert.deepEqual(parseWidgetLink(card.link), { action: 'journey', day: 1, widget: 'unknown' });
});

test('a day sealed today rests until tomorrow with the next hook', () => {
  const card = buildJourneyCard({
    journey: journey([{ completed: true, completedAt: NOW.getTime() - 60_000 }, { hook: 'Why the hour mattered' }]),
    hasHistory: false,
    suggestion: null,
    now: NOW,
  });
  assert.equal(card.kind, 'rest');
  assert.equal(card.eyebrow, 'DAY 1 OF 2 COMPLETE');
  assert.equal(card.title, 'Until tomorrow');
  assert.equal(card.body, 'Why the hour mattered');
  assert.equal(parseWidgetLink(card.link).action, 'home');
});

test('without a plan: the suggested next journey, else the invite', () => {
  const next = buildJourneyCard({ journey: null, hasHistory: true, suggestion: { title: 'Psalms for Real Life', subtitle: 'Honest prayers.' }, now: NOW });
  assert.equal(next.kind, 'next');
  assert.equal(next.eyebrow, 'CONTINUE YOUR PATH');
  assert.equal(next.title, 'Psalms for Real Life');

  const invite = buildJourneyCard({ journey: null, hasHistory: false, suggestion: null, now: NOW });
  assert.equal(invite.kind, 'invite');
  assert.equal(invite.eyebrow, 'START HERE');
  assert.equal(invite.title, 'Your daily reading');
  assert.equal(parseWidgetLink(invite.link).action, 'journey-new');
});

// ── Snapshot ─────────────────────────────────────────────────────────────────

test('the snapshot bakes a month of the Home verse card, day by day, starting today', () => {
  const snap = buildWidgetSnapshot({
    now: NOW, highlights: [], firstNeed: 'prayer', journey: null, hasHistory: false, suggestion: null,
    lastRead: { bookId: '1+corinthians', chapter: 13 },
  });
  assert.equal(snap.v, 1);
  assert.equal(snap.days.length, WIDGET_VERSE_DAYS);
  assert.equal(snap.days[0].date, localDateKey(NOW));
  // A brand-new reader: the curated opener for their first need, as on Home.
  assert.equal(snap.days[0].label, 'A VERSE TO BEGIN WITH');
  assert.equal(snap.days[0].text, STARTER_VERSES.prayer.verseText);
  assert.equal(snap.days[0].reference, 'Philippians 4:6');
  for (let i = 1; i < snap.days.length; i++) {
    const prev = new Date(`${snap.days[i - 1].date}T12:00:00`);
    const cur = new Date(`${snap.days[i].date}T12:00:00`);
    assert.equal(Math.round((cur - prev) / 86400000), 1);
  }
  assert.deepEqual(snap.lastRead, {
    reference: '1 Corinthians 13',
    short: '1 Cor 13',
    link: widgetLinks.read('1+corinthians', 13),
  });
});

test('a reader with plenty of saves sees their own verses, labelled as on Home', () => {
  const highlights = Array.from({ length: 8 }, (_, i) => ({
    id: `h${i}`, bookId: 'psalms', bookName: 'Psalms', chapter: 23, verse: i + 1,
    verseText: `Saved ${i + 1}`, color: 'y', translation: 'nlt', savedAt: i,
  }));
  const snap = buildWidgetSnapshot({
    now: NOW, highlights, firstNeed: 'prayer', journey: null, hasHistory: false, suggestion: null, lastRead: null,
  });
  assert.ok(snap.days.every(d => d.label === 'WORTH RETURNING TO' && d.text.startsWith('Saved')));
  // Rotates: consecutive days differ.
  assert.notEqual(snap.days[0].text, snap.days[1].text);
});

test('a day sealed today schedules the next day’s card for midnight', () => {
  const snap = buildWidgetSnapshot({
    now: NOW,
    highlights: [],
    firstNeed: undefined,
    journey: journey([{ completed: true, completedAt: NOW.getTime() - 60_000 }, { theme: 'Day Two' }]),
    hasHistory: false,
    suggestion: null,
    lastRead: null,
  });
  assert.equal(snap.journey.length, 2);
  assert.equal(snap.journey[0].card.kind, 'rest');
  assert.equal(snap.journey[1].from, localDateKey(new Date(2026, 8, 28)));
  assert.equal(snap.journey[1].card.kind, 'active');
  assert.equal(snap.journey[1].card.title, 'Day Two');
});

test('saved verses for the pin picker are newest first, ranges included, blanks dropped', () => {
  const snap = buildWidgetSnapshot({
    now: NOW,
    highlights: [
      { id: 'old', bookId: 'psalms', bookName: 'Psalms', chapter: 23, verse: 1, verseText: 'The LORD is my shepherd', color: 'y', translation: 'kjv', savedAt: 1 },
      { id: 'new', bookId: 'philippians', bookName: 'Philippians', chapter: 4, verse: 6, verseEnd: 7, verseText: 'Don’t worry…', color: 'y', translation: 'nlt', savedAt: 2 },
      { id: 'blank', bookId: 'john', bookName: 'John', chapter: 1, verse: 1, verseText: ' ', color: 'y', translation: 'nlt', savedAt: 3 },
    ],
    firstNeed: undefined,
    journey: null,
    hasHistory: false,
    suggestion: null,
    lastRead: null,
  });
  assert.deepEqual(snap.saved.map(s => s.id), ['new', 'old']);
  assert.equal(snap.saved[0].reference, 'Philippians 4:6-7');
});

test('too-long verses stay out of the legacy pin list', () => {
  const long = 'A'.repeat(WIDGET_VERSE_MAX_CHARS + 1);
  const snap = buildWidgetSnapshot({
    now: NOW,
    highlights: [
      { id: 'short', bookId: 'psalms', bookName: 'Psalms', chapter: 56, verse: 3, verseText: 'When I am afraid, I will put my trust in you.', color: 'y', translation: 'nlt', savedAt: 2 },
      { id: 'long', bookId: 'romans', bookName: 'Romans', chapter: 8, verse: 4, verseText: long, color: 'y', translation: 'nlt', savedAt: 3 },
    ],
    firstNeed: 'prayer',
    journey: null,
    hasHistory: false,
    suggestion: null,
    lastRead: null,
  });
  assert.deepEqual(snap.saved.map(s => s.id), ['short']);
});

test('Verse of the Day: two weeks ahead, same verse for everyone that day, unfetched days left out', async () => {
  const { verseOfTheDay, VOTD_POOL } = await import('../lib/widgets/verseOfTheDay.ts');
  const { votdKey, votdRefsAhead, WIDGET_VOTD_DAYS } = await import('../lib/widgets/widgetSnapshot.ts');
  const refs = votdRefsAhead(NOW);
  const texts = new Map(refs.map(r => [votdKey(r), `Text of ${votdKey(r)}`]));
  texts.delete(votdKey(verseOfTheDay(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + 3, 12))));
  const snap = buildWidgetSnapshot({
    now: NOW, highlights: [], firstNeed: undefined, journey: null, hasHistory: false,
    suggestion: null, lastRead: null, votdTexts: texts,
  });
  assert.equal(snap.votd.length, WIDGET_VOTD_DAYS - 1);
  assert.equal(snap.votd[0].date, localDateKey(NOW));
  assert.equal(snap.votd[0].label, 'VERSE OF THE DAY');
  assert.ok(snap.votd[0].link.startsWith('bibleapp://widget/verse?'));
  // Consecutive days differ, and every pool entry names a real book.
  assert.notEqual(snap.votd[0].reference, snap.votd[1].reference);
  const { BIBLE_BOOKS } = await import('../constants/BibleBooks.ts');
  for (const r of VOTD_POOL) {
    const book = BIBLE_BOOKS.find(b => b.id === r.bookId);
    assert.ok(book && r.chapter <= book.chapters, `${r.bookId} ${r.chapter}`);
  }
  // Without texts (offline first run) there's simply no Verse of the Day yet.
  const offline = buildWidgetSnapshot({
    now: NOW, highlights: [], firstNeed: undefined, journey: null, hasHistory: false, suggestion: null, lastRead: null,
  });
  assert.deepEqual(offline.votd, []);
});

test('verses chosen in the reader go to their own placement, with a reference and link', () => {
  const snap = buildWidgetSnapshot({
    now: NOW, highlights: [], firstNeed: undefined, journey: null, hasHistory: false, suggestion: null, lastRead: null,
    chosen: {
      lock: { bookId: 'john', bookName: 'John', chapter: 3, verse: 16, verseEnd: 17, text: 'For God  so loved the world.' },
    },
  });
  assert.equal(snap.chosen.home, undefined);
  assert.equal(snap.chosen.lock.reference, 'John 3:16-17');
  assert.equal(snap.chosen.lock.text, 'For God so loved the world.');
  assert.equal(parseWidgetLink(snap.chosen.lock.link).action, 'verse');
});

test('widget intro: readers from before the update see it at once; new readers after 3 days', async () => {
  const { shouldShowWidgetIntro, widgetIntroCohort, WIDGET_INTRO_NEW_READER_DAYS } =
    await import('../lib/widgets/widgetIntroRule.ts');
  const today = '2026-09-29';

  // Cohort, decided on the first open of the new build.
  assert.equal(widgetIntroCohort(['2026-09-12', today], today), 'existing');
  assert.equal(widgetIntroCohort([today], today), 'new');
  assert.equal(widgetIntroCohort([], today), 'new');

  // An existing reader sees it right away, even with only a day or two of use.
  assert.equal(shouldShowWidgetIntro({ cohort: 'existing', done: false }, 1), true);
  // A new reader waits for their third day of use.
  assert.equal(WIDGET_INTRO_NEW_READER_DAYS, 3);
  assert.equal(shouldShowWidgetIntro({ cohort: 'new', done: false }, 1), false);
  assert.equal(shouldShowWidgetIntro({ cohort: 'new', done: false }, 2), false);
  assert.equal(shouldShowWidgetIntro({ cohort: 'new', done: false }, 3), true);
  // Closed, walked through, or a widget already added: never again.
  assert.equal(shouldShowWidgetIntro({ cohort: 'existing', done: true }, 10), false);
  assert.equal(shouldShowWidgetIntro({ cohort: 'new', done: true }, 10), false);
  // Not loaded yet: nothing flashes in.
  assert.equal(shouldShowWidgetIntro(null, 10), false);
});
