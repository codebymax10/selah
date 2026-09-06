import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

test('a journey reader opens and navigates without moving the mounted Bible tab or persisted position', async () => {
  const h = createHarness();
  const store = h.load('lib/localDataStore.ts');
  const lastRead = h.load('lib/useLastRead.ts');
  const { useBibleReaderLocation } = h.load('lib/useBibleReaderLocation.ts');
  const handoff = h.load('lib/journeyReading.ts');
  const original = { bookId: 'romans', chapter: 8 };
  await store.writeLastReadData(original);
  await lastRead.primeLastReadSnapshot();
  const tab = h.mount(() => useBibleReaderLocation());
  await flush();
  const session = { journeyId: 'journey-1', dayIndex: 0, passage: { bookId: 'john', chapter: 1, verseStart: 35, verseEnd: 42 } };
  handoff.setJourneyReading(session);
  assert.equal(handoff.peekJourneyReading(), session);
  assert.equal(handoff.peekJourneyReading(), session, 'rendering must not consume the handoff');
  const reader = h.mount(() => useBibleReaderLocation(session.passage));
  await flush();
  assert.equal(handoff.consumeJourneyReading(), session);
  assert.equal(handoff.consumeJourneyReading(), null);
  assert.equal(handoff.isJourneyReadingChapter(session, reader.render()[0]), true);
  assert.deepEqual(tab.render()[0], original);
  for (const destination of [{ bookId: 'john', chapter: 2 }, { bookId: 'psalms', chapter: 23 }]) {
    reader.result[1](destination);
    assert.deepEqual(reader.render()[0], destination);
    assert.equal(handoff.isJourneyReadingChapter(session, reader.result[0]), false);
    assert.deepEqual(tab.render()[0], original);
    assert.deepEqual(await store.readLastReadData(), original);
  }
  reader.unmount();
  const resumed = { bookId: 'romans', chapter: 9 };
  tab.result[1](resumed);
  assert.deepEqual(tab.render()[0], resumed);
  await flush();
  assert.deepEqual(await store.readLastReadData(), resumed);
  tab.unmount();
});

test('journey completion eligibility requires both the book and the chapter', () => {
  const h = createHarness();
  const { isJourneyReadingChapter } = h.load('lib/journeyReading.ts');
  const session = { journeyId: 'journey-1', dayIndex: 0, passage: { bookId: 'john', chapter: 1, verseStart: 35, verseEnd: 42 } };
  assert.equal(isJourneyReadingChapter(session, { bookId: 'john', chapter: 1 }), true);
  assert.equal(isJourneyReadingChapter(session, { bookId: 'john', chapter: 2 }), false);
  assert.equal(isJourneyReadingChapter(session, { bookId: 'mark', chapter: 1 }), false);
  assert.equal(isJourneyReadingChapter(null, { bookId: 'john', chapter: 1 }), false);
});

test('Customize reset writes the same defaults used by storage hydration', async () => {
  const h = createHarness();
  const store = h.load('lib/localDataStore.ts');
  const settings = h.load('lib/useBibleReaderSettings.ts');
  const defaults = await store.readReaderSettingsData();
  const view = h.mount(settings.useBibleReaderSettings);
  await flush();
  view.render()[1]({ layout: 'verses', fontSize: 28, lineSpacing: 18 });
  await flush();
  assert.equal((await store.readReaderSettingsData()).layout, 'verses');
  view.render()[2]();
  await flush();
  assert.equal(settings.DEFAULT_BIBLE_READER_SETTINGS, store.DEFAULT_READER_SETTINGS);
  assert.deepEqual(view.render()[0], defaults);
  assert.deepEqual(await store.readReaderSettingsData(), defaults);
  assert.equal(defaults.layout, 'paragraph');
  view.unmount();
});

test('both readers share edits and reset without overwriting each other', async () => {
  const h = createHarness();
  const store = h.load('lib/localDataStore.ts');
  const settings = h.load('lib/useBibleReaderSettings.ts');
  const tab = h.mount(settings.useBibleReaderSettings), reader = h.mount(settings.useBibleReaderSettings);
  await flush();
  reader.render()[1]({ fontSize: 28, layout: 'verses' });
  tab.result[1]({ lineSpacing: 18 }); // The callback predates the other edit.
  assert.deepEqual(tab.render()[0], reader.render()[0]);
  assert.equal(tab.result[0].fontSize, 28);
  assert.equal(tab.result[0].lineSpacing, 18);
  await flush();
  assert.deepEqual(await store.readReaderSettingsData(), tab.result[0]);
  reader.result[2]();
  assert.deepEqual(tab.render()[0], settings.DEFAULT_BIBLE_READER_SETTINGS);
  await flush();
  assert.deepEqual(await store.readReaderSettingsData(), tab.result[0]);
  tab.unmount(); reader.unmount();
});

test('a delayed settings hydration cannot undo a shared edit', async () => {
  const pending = deferred();
  const defaults = { theme: 'light', font: 'newsreader', fontSize: 20, lineSpacing: 12, layout: 'paragraph' };
  const h = createHarness({ '@/lib/localDataStore': {
    DEFAULT_READER_SETTINGS: defaults, readReaderSettingsData: () => pending.promise,
    writeReaderSettingsData: async () => {}, normalizeReaderSettings: s => s, subscribeLocalData: () => () => {},
  } });
  const { useBibleReaderSettings } = h.load('lib/useBibleReaderSettings.ts');
  const tab = h.mount(useBibleReaderSettings), reader = h.mount(useBibleReaderSettings);
  reader.result[1]({ fontSize: 28 });
  pending.resolve(defaults); await flush();
  assert.equal(tab.render()[0].fontSize, 28);
  assert.equal(reader.render()[0].fontSize, 28);
  tab.unmount(); reader.unmount();
});
