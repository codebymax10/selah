const { withAndroidStyles } = require('@expo/config-plugins');
const { readXMLAsync, writeXMLAsync } = require('@expo/config-plugins/build/utils/XML');
const fs = require('node:fs/promises');
const path = require('node:path');

// Expo SDK 54 puts this Android 13 attribute in the unqualified style. Keep
// older devices on the shared base and apply the attribute only on API 33+.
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
  xml.resources.style = (xml.resources.style ?? []).filter(style => style.$.name !== variant.$.name);
  xml.resources.style.push(variant);
  await writeXMLAsync({ path: file, xml });
  return mod;
});
module.exports.splitSplashStyles = splitSplashStyles;
