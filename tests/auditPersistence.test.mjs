import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, flush, deferred } from './helpers/hookHarness.mjs';

const rootAnswer = { question: 'Private question', answer: 'Answer', passages: [], translation: 'web' };
const highlight = verse => ({ bookId: 'john', bookName: 'John', chapter: 3, verse, verseText: 'fixture', color: 'fixture', translation: 'web' });

test('late Ask and Library callbacks cannot overwrite the next account or its shared snapshots', async () => {
  const h = createHarness();
  const data = h.load('lib/localDataStore.ts');
  const ask = h.load('lib/useAskHistory.ts');
  const library = h.load('lib/useLibrary.ts');
  const a = h.mount(ask.useAskHistory), aLibrary = h.mount(library.useLibrary);
  await flush();
  const original = a.result.saveResult(rootAnswer);
  aLibrary.result.saveHighlight(highlight(16));
  await flush();
  a.unmount(); aLibrary.unmount();
  h.setScope('account-b');
  await data.writeAskHistoryData([{ ...rootAnswer, id: 'b', question: 'B history', createdAt: 1, followUps: [] }]);
  await ask.primeAskHistorySnapshot();
  await library.primeLibrarySnapshot();
  const b = h.mount(ask.useAskHistory), bLibrary = h.mount(library.useLibrary);
  await flush();
  bLibrary.result.saveHighlight(highlight(17));
  await flush();
  const before = new Map(h.disk);
  a.result.addFollowUp(original.id, 'private followup', 'private answer', []);
  a.result.saveResult(rootAnswer);
  a.result.clearAll();
  aLibrary.result.saveHighlight(highlight(18));
  aLibrary.result.saveInsight(rootAnswer);
  aLibrary.result.clearAll();
  await flush();
  assert.deepEqual(h.disk, before);
  assert.equal(b.render().items[0].question, 'B history');
  assert.deepEqual(bLibrary.render().highlights.map(item => item.verse), [17]);
  b.unmount(); bLibrary.unmount();
});

test('scope ownership rejects an old callback even without an unmount and after returning to the same identity', async () => {
  const h = createHarness();
  const ask = h.load('lib/useAskHistory.ts');
  const a = h.mount(ask.useAskHistory);
  await flush();
  h.setScope('account-b'); h.setScope('account-a');
  a.result.saveResult(rootAnswer);
  await flush();
  assert.equal(h.disk.size, 0);
  a.unmount();
});

test('guest Library saves notify Home/reminder subscribers and concurrent hook callbacks merge additions', async () => {
  const h = createHarness();
  const data = h.load('lib/localDataStore.ts');
  const library = h.load('lib/useLibrary.ts');
  const a = h.mount(library.useLibrary), b = h.mount(library.useLibrary);
  await flush();
  let events = 0;
  const unsubscribe = data.subscribeLocalData('library', () => { events += 1; });
  a.result.saveHighlight(highlight(16));
  b.result.saveHighlight(highlight(17));
  a.result.saveNote({ ...highlight(16), noteText: 'My note' });
  // Shared snapshots update synchronously, before any subscriber disk reads.
  assert.deepEqual(b.render().highlights.map(item => item.verse), [16, 17]);
  await flush();
  const persisted = await data.readLibraryData();
  assert.deepEqual(persisted.highlights.map(item => item.verse), [16, 17]);
  assert.equal(persisted.notes.length, 1);
  assert.ok(events >= 3);
  b.result.deleteHighlight('john', 3, 16, 'web');
  assert.deepEqual(a.render().highlights.map(item => item.verse), [17]);
  await flush();
  assert.deepEqual((await data.readLibraryData()).highlights.map(item => item.verse), [17]);
  unsubscribe(); a.unmount(); b.unmount();
});

test('recreating a saved conversation preserves every prior turn and its supporting passages', async () => {
  const h = createHarness();
  const data = h.load('lib/localDataStore.ts');
  const ask = h.load('lib/useAskHistory.ts');
  const history = h.mount(ask.useAskHistory);
  await flush();
  const followUps = [1, 2].map(n => ({ id: `old-${n}`, question: `Q${n}`, answer: `A${n}`, passages: [{ bookId: 'john', chapter: n, verse: 1 }], createdAt: n }));
  const restored = history.result.saveResult({ ...rootAnswer, followUps });
  history.result.addFollowUp(restored.id, 'Next', 'Next answer', []);
  await flush();
  const [saved] = await data.readAskHistoryData();
  assert.deepEqual(saved.followUps.slice(0, 2), followUps);
  assert.equal(saved.followUps[2].question, 'Next');
  history.unmount();
});

test('a delayed collection refresh cannot roll back a newer mutation or cross accounts', async () => {
  const h = createHarness();
  const { createScopedCollectionStore } = h.load('lib/scopedCollectionStore.ts');
  const response = deferred();
  const writes = [];
  const store = createScopedCollectionStore([], () => response.promise, async value => { writes.push(value); });
  const read = store.refresh();
  store.mutate(current => [...current, 'new']);
  response.resolve(['stale']);
  await read; await flush();
  assert.deepEqual(store.getSnapshot(), ['new']);
  assert.deepEqual(writes, [['new']]);
  const late = deferred();
  const other = createScopedCollectionStore([], () => late.promise, async () => {});
  const pending = other.refresh();
  h.setScope('account-b');
  late.resolve(['private-a']);
  await pending;
  assert.deepEqual(other.getSnapshot(), []);
});

test('scope activation drains accepted collection saves before switching accounts', async () => {
  const scopeMock = {};
  const h = createHarness({ '@/lib/localDataScope': scopeMock, 'react-native': { Platform: { OS: 'android' } } });
  h.storage.multiGet = async keys => keys.map(key => [key, h.disk.get(key) ?? null]);
  h.storage.multiRemove = async keys => keys.forEach(key => h.disk.delete(key));
  h.storage.multiSet = async entries => entries.forEach(([key, value]) => h.disk.set(key, value));
  h.disk.set('selah_local_scope_migration_v1', 'done');
  const scope = h.load('lib/localDataScope.ts');
  Object.assign(scopeMock, scope);
  await scope.activateLocalDataScope('a');
  const { createScopedCollectionStore } = h.load('lib/scopedCollectionStore.ts');
  const firstWrite = deferred();
  const saved = new Map();
  let writes = 0;
  const store = createScopedCollectionStore([], async () => [], async value => {
    const owner = scope.getActiveLocalDataScope();
    if (++writes === 1) await firstWrite.promise;
    saved.set(owner, value);
  });
  store.mutate(items => [...items, 'first']);
  store.mutate(items => [...items, 'second']);
  await flush();
  const transition = scope.activateLocalDataScope('b');
  await flush();
  firstWrite.resolve();
  await transition;
  await flush();
  assert.deepEqual(saved.get('user:a'), ['first', 'second']);
  assert.equal(saved.has('user:b'), false);
});
