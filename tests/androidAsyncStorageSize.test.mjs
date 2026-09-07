import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const plugin = require('../plugins/withAndroidAsyncStorageSize.js');

test('the Android AsyncStorage database size is written once, replacing a stale value', () => {
  const base = [
    { type: 'property', key: 'newArchEnabled', value: 'true' },
    { type: 'comment', value: 'keep me' },
  ];
  const once = plugin.setAsyncStorageSize(base, 50);
  assert.deepEqual(once.slice(0, 2), base, 'other properties are untouched');
  assert.deepEqual(once.at(-1), { type: 'property', key: plugin.PROPERTY_KEY, value: '50' });

  const again = plugin.setAsyncStorageSize(once, 80);
  assert.equal(again.filter(item => item.key === plugin.PROPERTY_KEY).length, 1, 'regeneration never duplicates the property');
  assert.equal(again.at(-1).value, '80');
});
