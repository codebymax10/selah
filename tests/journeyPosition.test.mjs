import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness, deferred, flush } from './helpers/hookHarness.mjs';

function fixture() {
  let background;
  const h = createHarness({ 'react-native': { AppState: { addEventListener: (_name, fn) => { background = fn; return { remove() {} }; } } } });
  return { h, module: h.load('lib/useJourneyPosition.ts'), background: () => background('background') };
}

test('scrolling resumes after content layout and flushes before leaving or backgrounding', async () => {
  const { h, module, background } = fixture();
  const key = 'account-a:selah_journey_positions_v1';
  h.disk.set(key, JSON.stringify({ day: 480 }));
  const scrolls = [];
  const scroll = { current: { scrollTo: args => scrolls.push(args) } };
  const view = h.mount(() => module.useJourneyPosition('day', scroll));
  view.result.onScroll({ nativeEvent: { contentOffset: { y: 0 } } }); // initial layout must not erase progress
  await flush(); assert.deepEqual(scrolls, []);
  view.result.onContentSizeChange(300, 1800);
  assert.deepEqual(scrolls, [{ y: 480, animated: false }]);
  view.result.onScroll({ nativeEvent: { contentOffset: { y: 700 } } });
  background(); await flush();
  assert.equal(JSON.parse(h.disk.get(key)).day, 700);
  view.result.onScroll({ nativeEvent: { contentOffset: { y: 900 } } });
  view.unmount(); await flush();
  assert.equal(JSON.parse(h.disk.get(key)).day, 900);
});

test('concurrent day and Scripture saves preserve both offsets and do not touch another account', async () => {
  const { h, module } = fixture();
  await Promise.all([
    module.saveJourneyPosition('a', 'day', 120),
    module.saveJourneyPosition('a', 'passage', 200),
    module.saveJourneyPosition('b', 'day', 50),
  ]);
  assert.deepEqual(JSON.parse(h.disk.get('a')), { day: 120, passage: 200 });
  assert.deepEqual(JSON.parse(h.disk.get('b')), { day: 50 });
});

test('malformed position maps recover and saved positions stay bounded', async () => {
  const { h, module } = fixture();
  h.disk.set('a', 'null');
  await module.saveJourneyPosition('a', 'day', 100);
  assert.deepEqual(JSON.parse(h.disk.get('a')), { day: 100 });
  h.disk.set('a', JSON.stringify(Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`old-${i}`, i]))));
  await module.saveJourneyPosition('a', 'new', 2);
  const stored = JSON.parse(h.disk.get('a'));
  assert.equal(Object.keys(stored).length, 80);
  assert.equal(stored['old-0'], undefined);
  assert.equal(stored.new, 2);
});
