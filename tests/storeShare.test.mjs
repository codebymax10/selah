import assert from 'node:assert/strict';
import test from 'node:test';

import { getStoreSharePayload, getStoreShareUrl } from '../lib/storeShare.ts';

const IOS_STORE_URL = 'https://apps.apple.com/us/app/selah/id1234567890';
const ANDROID_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.selahbible.reader';

test('shares no store URL before the listings are configured', () => {
  assert.equal(getStoreShareUrl('ios', {}), undefined);
  assert.equal(getStoreShareUrl('android', {}), undefined);
});

test('accepts the canonical App Store listing URL on iOS', () => {
  assert.equal(getStoreShareUrl('ios', { ios: IOS_STORE_URL }), IOS_STORE_URL);
});

test('accepts the canonical Play Store listing URL on Android', () => {
  assert.equal(
    getStoreShareUrl('android', { android: ANDROID_STORE_URL }),
    ANDROID_STORE_URL,
  );
});

test('rejects the old incomplete App Store URL', () => {
  assert.equal(
    getStoreShareUrl('ios', { ios: 'https://apps.apple.com/app/selah' }),
    undefined,
  );
});

test('rejects a Play Store URL for the old Android package', () => {
  assert.equal(
    getStoreShareUrl('android', {
      android: 'https://play.google.com/store/apps/details?id=app.selah.bible',
    }),
    undefined,
  );
});

test('rejects store URLs configured for the wrong platform', () => {
  assert.equal(getStoreShareUrl('ios', { ios: ANDROID_STORE_URL }), undefined);
  assert.equal(getStoreShareUrl('android', { android: IOS_STORE_URL }), undefined);
});

test('falls back to a message without a dead URL', () => {
  assert.deepEqual(getStoreSharePayload('ios', {}), {
    message: 'Selah — a quiet place to read and return to Scripture.',
  });
});

test('adds a validated store URL to the share payload', () => {
  assert.deepEqual(getStoreSharePayload('android', { android: ANDROID_STORE_URL }), {
    message:
      'Selah — a quiet place to read and return to Scripture. ' + ANDROID_STORE_URL,
    url: ANDROID_STORE_URL,
  });
});

test('ships with the live store listings when no env override is set', () => {
  assert.equal(
    getStoreShareUrl('ios'),
    'https://apps.apple.com/app/selah-bible-app-for-beginners/id6782827758',
  );
  assert.equal(getStoreShareUrl('android'), ANDROID_STORE_URL);
});

test('on iOS the link travels once, as the url item, not repeated in the text', () => {
  assert.deepEqual(getStoreSharePayload('ios', { ios: IOS_STORE_URL }), {
    message: 'Selah — a quiet place to read and return to Scripture.',
    url: IOS_STORE_URL,
  });
});
