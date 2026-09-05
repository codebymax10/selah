import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred } from './helpers/hookHarness.mjs';

for (const change of ['feeling', 'passage', 'translation', 'daily verse']) {
  test(`a changed ${change} hides previous content and ignores late results/errors`, async () => {
    const h = createHarness();
    const { useKeyedAsyncResult } = h.load('lib/useKeyedAsyncResult.ts');
    let key = 'first';
    const view = h.mount(() => useKeyedAsyncResult(key));
    const old = deferred();
    const running = view.result.run(() => old.promise, 'fallback');
    assert.equal(view.render().loading, true);
    key = `next ${change}`;
    assert.equal(view.render().loading, false);
    const next = deferred();
    const nextRun = view.result.run(() => next.promise, 'fallback');
    old.resolve('Prayer or devotional for old verse');
    assert.equal(await running, false);
    assert.equal(view.render().loading, true, 'old completion cannot stop the new spinner');
    assert.equal(view.result.value, null);
    next.resolve('New passage response');
    assert.equal(await nextRun, true);
    assert.equal(view.render().value, 'New passage response');
    key = 'third';
    assert.equal(view.render().value, null, 'completed content is bound to its passage too');
    const failed = deferred();
    const failing = view.result.run(() => failed.promise, 'fallback');
    key = 'fourth'; view.render();
    failed.reject(new Error('Old failure'));
    await failing;
    assert.equal(view.render().error, null);
    view.unmount();
  });
}

test('close/reopen, overlapping requests and unmount invalidate pending passage generation', async () => {
  const h = createHarness();
  const { useKeyedAsyncResult } = h.load('lib/useKeyedAsyncResult.ts');
  const view = h.mount(() => useKeyedAsyncResult('same passage'));
  const first = deferred();
  const p1 = view.result.run(() => first.promise, 'fallback');
  view.result.reset(); view.render();
  const second = deferred();
  const p2 = view.result.run(() => second.promise, 'fallback');
  first.resolve('Old'); await p1;
  assert.equal(view.render().loading, true);
  view.unmount();
  second.resolve('Unmounted');
  assert.equal(await p2, false);
});

test('an unchanged passage retains its completed devotional without another generation', async () => {
  const h = createHarness();
  const { useKeyedAsyncResult } = h.load('lib/useKeyedAsyncResult.ts');
  const view = h.mount(() => useKeyedAsyncResult('john:3:16:web'));
  let calls = 0;
  await view.result.run(async () => { calls += 1; return 'Reflection'; }, 'fallback');
  assert.equal(view.render().value, 'Reflection');
  assert.equal(view.render().value, 'Reflection');
  assert.equal(calls, 1);
  view.unmount();
});

test('returning to a passage while its old request is pending cannot leave a stuck spinner', async () => {
  const h = createHarness();
  const { useKeyedAsyncResult } = h.load('lib/useKeyedAsyncResult.ts');
  let key = 'A';
  const view = h.mount(() => useKeyedAsyncResult(key));
  const old = deferred();
  const running = view.result.run(() => old.promise, 'fallback');
  key = 'B'; view.render();
  key = 'A';
  assert.equal(view.render().loading, false);
  old.resolve('stale A');
  assert.equal(await running, false);
  assert.equal(view.render().value, null);
  view.unmount();
});
