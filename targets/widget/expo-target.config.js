// The iOS widget extension (home screen + lock screen). Generated into the
// Xcode project by @bacons/apple-targets on `expo prebuild`; everything in this
// folder is the target's source. The app hands the widgets their data through
// the App Group below (see lib/widgets/syncWidgets.ts ↔ Snapshot.swift).
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'SelahWidgets',
  displayName: 'Selah',
  bundleIdentifier: '.widget',
  // AppIntentConfiguration (the lock-screen verse pin) and containerBackground
  // need iOS 17. On older iOS the app runs as before, just without widgets.
  deploymentTarget: '17.0',
  // The extension's build settings expect an AppIcon; reuse the app's flat icon.
  icon: '../../assets/images/ios-legacy-icon.png',
  frameworks: ['SwiftUI', 'WidgetKit', 'AppIntents'],
  colors: {
    $accent: { light: '#B5622E', dark: '#E0A672' },
    $widgetBackground: { light: '#FBF6EE', dark: '#242220' },
  },
  entitlements: {
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
