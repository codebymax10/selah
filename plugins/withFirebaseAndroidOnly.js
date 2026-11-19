// Firebase Analytics exists for ONE job: telling Google Ads (Android App campaign)
// which installs reached Home, so the campaign can optimize for real readers
// instead of the cheapest taps. The ads run on Android only, so Firebase is wired
// into Android only: the stock @react-native-firebase/app plugin also edits iOS
// and throws without a GoogleService-Info.plist. iOS autolinking is switched off
// in package.json (expo.autolinking.ios.exclude), and lib/firebaseConversions.ts no-ops off Android.
const path = require('path');
const { createRunOncePlugin, withPlugins } = require('expo/config-plugins');

const pluginRoot = path.dirname(require.resolve('@react-native-firebase/app/app.plugin.js'));
const android = require(path.join(pluginRoot, 'plugin/build/android'));

const withFirebaseAndroidOnly = config =>
  withPlugins(config, [
    android.withBuildscriptDependency,
    android.withApplyGoogleServicesPlugin,
    android.withCopyAndroidGoogleServices,
  ]);

module.exports = createRunOncePlugin(withFirebaseAndroidOnly, 'withFirebaseAndroidOnly', '1.0.0');
