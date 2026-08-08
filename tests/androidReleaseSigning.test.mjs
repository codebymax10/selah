import assert from 'node:assert/strict';
import test from 'node:test';

import appJson from '../app.json' with { type: 'json' };
import signingPlugin from '../plugins/withAndroidReleaseSigning.js';

const { applyAndroidReleaseSigning } = signingPlugin;

const BUILD_GRADLE_FIXTURE = `apply plugin: "com.android.application"

def projectRoot = rootDir.getAbsoluteFile().getParentFile().getAbsolutePath()

android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.debug
            minifyEnabled false
        }
    }
}
`;

test('release signing never falls back to the Android debug certificate', () => {
  const transformed = applyAndroidReleaseSigning(BUILD_GRADLE_FIXTURE);
  const buildTypes = transformed.slice(transformed.indexOf('    buildTypes {'));
  const releaseBuildType = buildTypes.slice(buildTypes.indexOf('        release {'));

  assert.doesNotMatch(releaseBuildType, /signingConfig signingConfigs\.debug/);
  assert.match(releaseBuildType, /signingConfig signingConfigs\.release/);
});

test('release signing reads an optional private local keystore configuration', () => {
  const transformed = applyAndroidReleaseSigning(BUILD_GRADLE_FIXTURE);

  assert.match(transformed, /rootProject\.file\("keystore\.properties"\)/);
  assert.match(transformed, /keystoreProperties\['storeFile'\]/);
  assert.match(transformed, /keystoreProperties\['storePassword'\]/);
  assert.match(transformed, /keystoreProperties\['keyAlias'\]/);
  assert.match(transformed, /keystoreProperties\['keyPassword'\]/);
});

test('the Gradle transformation is idempotent', () => {
  const transformed = applyAndroidReleaseSigning(BUILD_GRADLE_FIXTURE);

  assert.equal(applyAndroidReleaseSigning(transformed), transformed);
});

test('Expo registers the signing plugin and canonical Android package', () => {
  assert.equal(
    appJson.expo.plugins.includes('./plugins/withAndroidReleaseSigning'),
    true,
  );
  assert.equal(appJson.expo.android.package, 'com.selahbible.reader');
});
