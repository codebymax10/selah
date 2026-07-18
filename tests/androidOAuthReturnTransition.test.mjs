import assert from 'node:assert/strict';
import test from 'node:test';

import appJson from '../app.json' with { type: 'json' };
import oauthTransitionPlugin from '../plugins/withAndroidOAuthReturnTransition.js';

const { applyAndroidOAuthReturnTransition } = oauthTransitionPlugin;

const MAIN_ACTIVITY_FIXTURE = `package com.selahbible.reader

import android.os.Bundle
import com.facebook.react.ReactActivity

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }
}
`;

test('Android OAuth returns suppress the activity-level slide', () => {
  const transformed = applyAndroidOAuthReturnTransition(MAIN_ACTIVITY_FIXTURE);

  assert.match(transformed, /import android\.content\.Intent/);
  assert.match(transformed, /override fun onNewIntent\(intent: Intent\)/);
  assert.match(transformed, /data\?\.scheme == "bibleapp"/);
  assert.match(transformed, /data\.host == "auth"/);
  assert.match(transformed, /data\.path == "\/callback"/);
  assert.match(transformed, /overridePendingTransition\(0, 0\)/);
});

test('warm Android OAuth returns install the loading cover before React resumes', () => {
  const transformed = applyAndroidOAuthReturnTransition(MAIN_ACTIVITY_FIXTURE);
  const methodStart = transformed.indexOf('override fun onNewIntent(intent: Intent)');
  const methodEnd = transformed.indexOf('private fun isSelahOAuthCallback');
  const warmReturnMethod = transformed.slice(methodStart, methodEnd);

  const install = warmReturnMethod.indexOf('installOAuthReturnCover()');
  const resumeReact = warmReturnMethod.indexOf('super.onNewIntent(intent)');
  assert.notEqual(install, -1);
  assert.ok(install < resumeReact);
  assert.match(warmReturnMethod, /overridePendingTransition\(0, 0\)/);
});

test('a process-recreated OAuth return skips the lingering S launch screen', () => {
  const transformed = applyAndroidOAuthReturnTransition(MAIN_ACTIVITY_FIXTURE);
  const create = transformed.indexOf('val isOAuthColdStart = isSelahOAuthCallback(intent)');
  const reactCreate = transformed.indexOf('super.onCreate(null)');
  const install = transformed.indexOf('installOAuthReturnCover()', reactCreate);

  assert.notEqual(create, -1);
  assert.ok(create < reactCreate);
  assert.ok(reactCreate < install);
  assert.match(transformed, /SplashScreenManager\.hide\(\)/);
  assert.match(transformed, /tag = "selah_launch_overlay"/);
  assert.match(transformed, /Color\.rgb\(245, 239, 229\)/);
  assert.match(transformed, /text = "SELAH"/);
});

test('the Android OAuth transition transformation is idempotent', () => {
  const transformed = applyAndroidOAuthReturnTransition(MAIN_ACTIVITY_FIXTURE);
  assert.equal(applyAndroidOAuthReturnTransition(transformed), transformed);
});

test('Expo registers the Android OAuth return transition plugin', () => {
  assert.equal(
    appJson.expo.plugins.includes('./plugins/withAndroidOAuthReturnTransition'),
    true,
  );
});
