const { withAndroidStyles } = require('@expo/config-plugins');
const { readXMLAsync, writeXMLAsync } = require('@expo/config-plugins/build/utils/XML');
const fs = require('node:fs/promises');
const path = require('node:path');

// Expo SDK 54 puts this Android 13 attribute in the unqualified style. Keep
// older devices on the shared base and apply the attribute only on API 33+.
// Mods run last-registered-first, so this plugin must be listed BEFORE
// expo-splash-screen in app.json to see (and split) the styles it writes.
function splitSplashStyles(xml) {
  const styles = xml.resources.style ?? [];
  const splash = styles.find(style => style.$.name === 'Theme.App.SplashScreen');
  if (!splash) return null;
  const existingBase = styles.find(style => style.$.name === 'Theme.App.SplashScreen.Base');
  const source = splash.item?.length ? splash : existingBase;
  if (!source) return null;
  const behavior = source.item?.find(item => item.$.name === 'android:windowSplashScreenBehavior')
    ?? { $: { name: 'android:windowSplashScreenBehavior' }, _: 'icon_preferred' };
  const base = {
    $: { name: 'Theme.App.SplashScreen.Base', parent: source.$.parent },
    item: (source.item ?? []).filter(item => item.$.name !== behavior.$.name),
  };
  const variant = { $: { name: splash.$.name, parent: base.$.name } };
  xml.resources.style = styles.filter(style => ![splash.$.name, base.$.name].includes(style.$.name));
  xml.resources.style.push(base, variant);
  return { ...variant, item: [behavior] };
}

module.exports = config => withAndroidStyles(config, async mod => {
  const variant = splitSplashStyles(mod.modResults);
  if (!variant) return mod;
  const directory = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/values-v33');
  const file = path.join(directory, 'styles.xml');
  await fs.mkdir(directory, { recursive: true });
  const xml = await readXMLAsync({ path: file, fallback: '<resources/>' });
  await writeXMLAsync({ path: file, xml: mergeVariantStyle(xml, variant) });
  return mod;
});

// A fresh (clean-prebuild) values-v33 file parses `<resources/>` to an empty
// string, not an object, so the resources node must be rebuilt before use.
function mergeVariantStyle(xml, variant) {
  const resources = xml.resources && typeof xml.resources === 'object' ? xml.resources : {};
  resources.style = (resources.style ?? []).filter(style => style.$.name !== variant.$.name);
  resources.style.push(variant);
  return { ...xml, resources };
}
module.exports.splitSplashStyles = splitSplashStyles;
module.exports.mergeVariantStyle = mergeVariantStyle;
