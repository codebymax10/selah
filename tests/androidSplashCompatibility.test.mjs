import assert from 'node:assert/strict';
import test from 'node:test';
import plugin from '../plugins/withAndroidSplashCompatibility.js';

test('generated splash styles isolate API 33 behavior and preserve the shared launch theme', () => {
  const common = { $: { name: 'postSplashScreenTheme' }, _: '@style/AppTheme' };
  const xml = { resources: { style: [
    { $: { name: 'AppTheme', parent: 'Theme.AppCompat' } },
    { $: { name: 'Theme.App.SplashScreen', parent: 'Theme.SplashScreen' }, item: [
      common,
      { $: { name: 'android:windowSplashScreenBehavior' }, _: 'icon_preferred' },
    ] },
  ] } };
  const variant = plugin.splitSplashStyles(xml);
  const base = xml.resources.style.find(style => style.$.name === variant.$.parent);
  assert.deepEqual(base.item, [common]);
  assert.equal(base.$.parent, 'Theme.SplashScreen');
  assert.equal(variant.item[0].$.name, 'android:windowSplashScreenBehavior');
  assert.equal(xml.resources.style[0].$.name, 'AppTheme');
  const once = structuredClone(xml);
  assert.deepEqual(plugin.splitSplashStyles(xml), variant);
  assert.deepEqual(xml, once, 'regeneration must not duplicate styles or introduce parent cycles');
});
