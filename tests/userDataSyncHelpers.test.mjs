import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SyncOperationError,
  applyPendingDeletes,
  clearMatchingDirtyVersions,
  requireSupabaseData,
  resolveScalarSyncAction,
  retryDelayMs,
  toSyncErrorInfo,
} from '../lib/userDataSyncHelpers.ts';

test('Supabase failures become operation-specific errors', () => {
  assert.throws(
    () => requireSupabaseData('upsert notes', {
      data: null,
      error: {
        message: 'row-level security policy rejected the write',
        code: '42501',
        details: 'new row violates row-level security policy',
      },
    }),
    error => {
      assert.ok(error instanceof SyncOperationError);
      assert.equal(error.operation, 'upsert notes');
      assert.equal(error.code, '42501');
      assert.match(error.message, /upsert notes/);
      assert.match(error.message, /row-level security/);
      return true;
    },
  );
});

test('sync error state keeps an actionable operation and code', () => {
  const info = toSyncErrorInfo(new SyncOperationError('fetch highlights', {
    message: 'network unavailable',
    code: 'PGRST000',
  }));

  assert.deepEqual(info, {
    operation: 'fetch highlights',
    message: 'Sync operation "fetch highlights" failed (PGRST000): network unavailable',
    code: 'PGRST000',
  });
});

test('clearing a completed dirty snapshot preserves edits made during the sync', () => {
  assert.deepEqual(
    clearMatchingDirtyVersions(
      { profile: 10, preferences: 22, library: 30 },
      { profile: 10, preferences: 20, library: 30 },
    ),
    { preferences: 22 },
  );
});

test('a clean scalar hydrates from remote without uploading its stale cache', () => {
  assert.deepEqual(
    resolveScalarSyncAction({
      remoteExists: true,
      bootstrapLocal: false,
      dirtyAtStart: undefined,
      dirtyNow: undefined,
    }),
    { applyRemote: true, pushLocal: false },
  );
});

test('an edit made during scalar hydration blocks the fetched remote snapshot', () => {
  assert.deepEqual(
    resolveScalarSyncAction({
      remoteExists: true,
      bootstrapLocal: false,
      dirtyAtStart: undefined,
      dirtyNow: 42,
    }),
    { applyRemote: false, pushLocal: false },
  );
});

test('dirty and bootstrap scalar values upload without being remotely hydrated', () => {
  assert.deepEqual(
    resolveScalarSyncAction({
      remoteExists: true,
      bootstrapLocal: false,
      dirtyAtStart: 41,
      dirtyNow: 41,
    }),
    { applyRemote: false, pushLocal: true },
  );
  assert.deepEqual(
    resolveScalarSyncAction({
      remoteExists: true,
      bootstrapLocal: true,
      dirtyAtStart: undefined,
      dirtyNow: undefined,
    }),
    { applyRemote: false, pushLocal: true },
  );
});

test('pending deletion tombstones prevent failed deletes from being merged back locally', () => {
  const result = applyPendingDeletes(
    {
      highlights: [
        { bookId: 'john', chapter: 3, verse: 16, translation: 'kjv', savedAt: 10 },
        { bookId: 'john', chapter: 3, verse: 17, translation: 'kjv', savedAt: 10 },
      ],
      notes: [{ id: 'note-1', savedAt: 10 }, { id: 'note-2', savedAt: 10 }],
      reflections: [{ id: 'reflection-1', savedAt: 10 }],
      insights: [{ id: 'insight-1', savedAt: 10 }],
    },
    [{ id: 'ask-1', createdAt: 10 }, { id: 'ask-2', createdAt: 10 }],
    [
      {
        id: 'highlight:john:3:16:kjv',
        kind: 'highlight',
        bookId: 'john',
        chapter: 3,
        verse: 16,
        translation: 'kjv',
        before: 20,
      },
      { id: 'note:note-1', kind: 'note', clientId: 'note-1', before: 20 },
      {
        id: 'clientId:ask_history:ask-1',
        kind: 'clientId',
        table: 'ask_history',
        clientId: 'ask-1',
      },
    ],
  );

  assert.deepEqual(result.library.highlights, [
    { bookId: 'john', chapter: 3, verse: 17, translation: 'kjv', savedAt: 10 },
  ]);
  assert.deepEqual(result.library.notes, [{ id: 'note-2', savedAt: 10 }]);
  assert.deepEqual(result.askHistory, [{ id: 'ask-2', createdAt: 10 }]);
});

test('deletion cutoffs preserve content recreated after the delete was queued', () => {
  const result = applyPendingDeletes(
    {
      highlights: [
        { bookId: 'john', chapter: 3, verse: 16, translation: 'kjv', savedAt: 25 },
      ],
      notes: [{ id: 'note-1', savedAt: 25 }],
      reflections: [{ id: 'reflection-new', savedAt: 25 }],
      insights: [],
    },
    [{ id: 'ask-new', createdAt: 25 }],
    [
      {
        id: 'highlight:john:3:16:kjv',
        kind: 'highlight',
        bookId: 'john',
        chapter: 3,
        verse: 16,
        translation: 'kjv',
        before: 20,
      },
      { id: 'note:note-1', kind: 'note', clientId: 'note-1', before: 20 },
      { id: 'clearLibrary', kind: 'clearLibrary', before: 20 },
      { id: 'clearAskHistory', kind: 'clearAskHistory', before: 20 },
    ],
  );

  assert.equal(result.library.highlights.length, 1);
  assert.equal(result.library.notes.length, 1);
  assert.equal(result.library.reflections.length, 1);
  assert.equal(result.askHistory.length, 1);
});

test('retry delay backs off and remains capped', () => {
  assert.equal(retryDelayMs(0), 2_000);
  assert.equal(retryDelayMs(3), 16_000);
  assert.equal(retryDelayMs(100), 60_000);
});
