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

test('API 33 variant merges into a freshly created (empty) values-v33 resources file', () => {
  const variant = { $: { name: 'Theme.App.SplashScreen', parent: 'Theme.App.SplashScreen.Base' }, item: [] };
  const fresh = plugin.mergeVariantStyle({ resources: '' }, variant);
  assert.deepEqual(fresh.resources.style, [variant]);
  const existing = plugin.mergeVariantStyle({ resources: { style: [variant, { $: { name: 'Other' } }] } }, variant);
  assert.deepEqual(existing.resources.style.map(style => style.$.name), ['Other', 'Theme.App.SplashScreen']);
});
