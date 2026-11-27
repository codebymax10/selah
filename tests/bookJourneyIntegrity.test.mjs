import assert from 'node:assert/strict';
import test from 'node:test';

import './helpers/aliasHooks.mjs';

globalThis.__DEV__ = false;
const { BOOK_STARTERS, STARTER_JOURNEYS, buildJourneyFromStarter, isBookJourney, bookFinishedLine, suggestNextJourney } =
  await import('../constants/StarterJourneys.ts');

// Last verse of every chapter (KJV versification, from getbible.net). A mark
// must point at a real verse; modern translations leave a few of these verses
// out (e.g. Mark 9:44), which the guide must not mark.
const VERSE_COUNTS = {
  mark: [45, 28, 35, 41, 43, 56, 37, 38, 50, 52, 33, 44, 37, 72, 47, 20],
  john: [51, 25, 36, 54, 47, 71, 53, 59, 41, 42, 57, 50, 38, 31, 27, 33, 26, 40, 42, 31, 25],
  acts: [26, 47, 26, 37, 42, 15, 60, 40, 43, 48, 30, 25, 52, 28, 41, 40, 34, 28, 41, 38, 40, 30, 35, 27, 27, 32, 44, 31],
  philippians: [30, 30, 21, 23],
};
// Verses NIV and NLT omit from the main text; a mark there would never show.
const OMITTED = new Set([
  'mark:7:16', 'mark:9:44', 'mark:9:46', 'mark:11:26', 'mark:15:28', 'john:5:4',
  'acts:8:37', 'acts:15:34', 'acts:24:7', 'acts:28:29',
]);

const words = text => text.trim().split(/\s+/).filter(Boolean).length;
const NO_QUOTES_OR_REFS = /["“”]|\d+:\d+/;

test('book journeys read their book in order, one whole chapter a day', () => {
  assert.ok(BOOK_STARTERS.length >= 1);
  for (const s of BOOK_STARTERS) {
    assert.equal(s.format, 'book', s.key);
    assert.ok(s.finishedLine && s.finishedLine.length <= 28, `${s.key} finishedLine`);
    const bookId = s.days[0].bookId;
    assert.ok(VERSE_COUNTS[bookId], `${s.key}: no verse table for ${bookId}`);
    for (const days of [s.days, ...(s.earlierEditions ?? [])]) {
      // Chapters in order with nothing skipped. A chapter is one day, or split
      // into short days (Mark 1's ramp) that pick up exactly where the last
      // left off and finish the chapter.
      let chapter = 0;
      let nextVerse = 1;
      days.forEach((d, i) => {
        const at = `${s.key} day ${i + 1}`;
        assert.equal(d.bookId, bookId, `${at} book`);
        if (d.chapter !== chapter) {
          assert.equal(nextVerse, 1, `${at}: chapter ${chapter} was left unfinished`);
          assert.equal(d.chapter, chapter + 1, `${at} chapter`);
          chapter = d.chapter;
        }
        assert.equal(d.verseStart, nextVerse, `${at} starts where the last day stopped`);
        const last = VERSE_COUNTS[bookId][d.chapter - 1];
        if (d.verseEnd == null || d.verseEnd === last) nextVerse = 1;
        else {
          assert.ok(d.verseEnd > d.verseStart && d.verseEnd < last, `${at} verse range`);
          nextVerse = d.verseEnd + 1;
        }
      });
      assert.equal(nextVerse, 1, `${s.key}: the last chapter was left unfinished`);
      assert.ok(chapter <= VERSE_COUNTS[bookId].length, `${s.key}: more chapters than the book`);
    }
  }
});

test('every book day carries its guide text in shape', () => {
  for (const s of BOOK_STARTERS) {
    s.days.forEach((d, i) => {
      const at = `${s.key} day ${i + 1}`;
      assert.ok(d.theme && words(d.theme) <= 7, `${at} theme`);
      assert.ok(d.hook && d.hook.length >= 10 && d.hook.length <= 90 && !NO_QUOTES_OR_REFS.test(d.hook), `${at} hook`);
      assert.equal(d.recap, undefined, `${at} has no recap line (removed Nov 10; the intro picks up yesterday)`);
      assert.ok(d.intro && words(d.intro) >= 30 && words(d.intro) <= 100, `${at} intro is ${words(d.intro ?? '')} words`);
      // A short ramp day (part of a chapter) gets a shorter wrap-up.
      const [lo, hi] = d.verseEnd != null ? [70, 130] : [90, 170];
      assert.ok(d.explanation && words(d.explanation) >= lo && words(d.explanation) <= hi, `${at} wrap-up is ${words(d.explanation ?? '')} words`);
      if (d.ask != null) assert.ok(d.ask.length >= 10 && d.ask.length <= 90 && d.ask.endsWith('?') && !NO_QUOTES_OR_REFS.test(d.ask), `${at} ask`);
      assert.ok(!/\btry (this|it)\b|\btoday,? (try|ask|take)\b/i.test(d.explanation), `${at} wrap-up ends in homework`);
      const marks = d.marks ?? [];
      // A short ramp day keeps it to one to three notes.
      const [fewest, most] = d.verseEnd != null ? [1, 3] : [2, 5];
      assert.ok(marks.length >= fewest && marks.length <= most, `${at} has ${marks.length} marks`);
      for (const m of marks) {
        const last = VERSE_COUNTS[d.bookId][d.chapter - 1];
        assert.ok(m.verse >= 1 && m.verse <= last, `${at} mark on missing verse ${m.verse}`);
        assert.ok(!OMITTED.has(`${d.bookId}:${d.chapter}:${m.verse}`), `${at} marks an omitted verse ${m.verse}`);
        assert.ok(m.note.length >= 4 && m.note.length <= 120 && !NO_QUOTES_OR_REFS.test(m.note), `${at} mark note on ${m.verse}`);
        assert.ok(m.phrase && m.phrase.split('|').every(alt => alt.trim().length >= 2), `${at} mark phrase on ${m.verse}`);
      }
    });
  }
});

test('a book journey builds with its intro, and is recognised as a book', () => {
  const journey = buildJourneyFromStarter('book-mark', 'nlt', null);
  assert.equal(isBookJourney(journey), true);
  assert.equal(bookFinishedLine(journey), 'You read Mark');
  assert.equal(journey.days[0].intro, BOOK_STARTERS[0].days[0].intro);
  assert.ok(journey.days.every(d => d.recap == null));
  const topical = buildJourneyFromStarter('who-is-jesus', 'nlt', null);
  assert.equal(isBookJourney(topical), false);
  assert.equal(bookFinishedLine(topical), null);
});

test('book journeys lead the catalogue and the next-step suggestions', () => {
  assert.equal(STARTER_JOURNEYS[0].format, 'book');
  const finishedTopical = buildJourneyFromStarter('who-is-jesus', 'nlt', null);
  const next = suggestNextJourney(finishedTopical, []);
  assert.equal(next.kind, 'starter');
  assert.equal(next.starter.key, 'book-mark');
});
