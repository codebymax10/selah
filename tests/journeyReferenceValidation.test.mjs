import assert from 'node:assert/strict';
import test from 'node:test';

async function loadValidator() {
  try {
    return await import('../lib/journey/validateJourneyReferences.ts');
  } catch {
    return {};
  }
}

const validDays = [1, 2, 3, 4, 5].map((verseStart, index) => ({
  index,
  completed: false,
  theme: `Trust ${verseStart}`,
  bookId: 'psalms',
  bookName: 'Psalms',
  chapter: 56,
  verseStart,
  verseEnd: verseStart,
}));

const loadPsalm56 = async () => ({
  verses: Array.from({ length: 13 }, (_, index) => ({
    verse: index + 1,
    text: `Verse ${index + 1}`,
  })),
});

test('custom journeys drop a proposed verse that does not exist', async () => {
  const { verifyJourneyDayReferences } = await loadValidator();
  assert.equal(typeof verifyJourneyDayReferences, 'function');
  const days = await verifyJourneyDayReferences(
    [
      ...validDays,
      {
        index: 5,
        completed: false,
        theme: 'Invented location',
        bookId: 'psalms',
        bookName: 'Psalms',
        chapter: 56,
        verseStart: 56,
        verseEnd: 56,
      },
    ],
    loadPsalm56,
  );

  assert.equal(days.length, 5);
  assert.equal(days.some(day => day.verseStart === 56), false);
});

test('custom journeys drop a range whose ending verse does not exist', async () => {
  const { verifyJourneyDayReferences } = await loadValidator();
  assert.equal(typeof verifyJourneyDayReferences, 'function');
  const days = await verifyJourneyDayReferences(
    [
      ...validDays,
      {
        index: 5,
        completed: false,
        theme: 'Invented range',
        bookId: 'psalms',
        bookName: 'Psalms',
        chapter: 56,
        verseStart: 6,
        verseEnd: 99,
      },
    ],
    loadPsalm56,
  );

  assert.equal(days.length, 5);
  assert.equal(days.some(day => day.verseEnd === 99), false);
});

test('custom journeys allow a range with a translation-specific internal verse gap', async () => {
  const { verifyJourneyDayReferences } = await loadValidator();
  assert.equal(typeof verifyJourneyDayReferences, 'function');
  const [day] = await verifyJourneyDayReferences(
    [{
      index: 0,
      completed: false,
      theme: 'Faith and surrender',
      bookId: 'matthew',
      bookName: 'Matthew',
      chapter: 17,
      verseStart: 20,
      verseEnd: 22,
    }],
    async () => ({
      verses: [{ verse: 20 }, { verse: 22 }],
    }),
  );

  assert.equal(day?.verseStart, 20);
  assert.equal(day?.verseEnd, 22);
});

test('custom journeys reject reversed ranges instead of silently changing them', async () => {
  const { verifyJourneyDayReferences } = await loadValidator();
  assert.equal(typeof verifyJourneyDayReferences, 'function');
  const days = await verifyJourneyDayReferences(
    [{ ...validDays[0], verseStart: 5, verseEnd: 3 }],
    loadPsalm56,
  );

  assert.equal(days.length, 0);
});

test('custom journeys fail closed when too few verified days remain', async () => {
  const { verifyJourneyDayReferences } = await loadValidator();
  assert.equal(typeof verifyJourneyDayReferences, 'function');
  const invalidDays = Array.from({ length: 5 }, (_, index) => ({
    index,
    completed: false,
    theme: `Invalid ${index + 1}`,
    bookId: 'psalms',
    bookName: 'Psalms',
    chapter: 56,
    verseStart: 50 + index,
    verseEnd: 50 + index,
  }));

  const days = await verifyJourneyDayReferences(invalidDays, loadPsalm56);
  assert.equal(days.length, 0);
});

test('journey verification loads each unique chapter once', async () => {
  const { verifyJourneyDayReferences } = await loadValidator();
  assert.equal(typeof verifyJourneyDayReferences, 'function');
  let calls = 0;
  await verifyJourneyDayReferences(
    validDays,
    async () => {
      calls += 1;
      return loadPsalm56();
    },
  );

  assert.equal(calls, 1);
});
