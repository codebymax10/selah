const { withXcodeProject } = require('@expo/config-plugins');

// The paid "Sumesh Paul" Apple Developer team. `expo prebuild` (which `expo
// run:ios` triggers) regenerates ios/ and clears DEVELOPMENT_TEAM, breaking
// signing for device/App Store builds. This plugin re-applies the team + automatic
// signing on every prebuild so the native project stays signable without manually
// re-selecting the team in Xcode each time.
const APPLE_TEAM_ID = '7DU2H5L58U';

module.exports = function withSigning(config) {
  return withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const configurations = project.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configurations)) {
      const entry = configurations[key];
      const buildSettings = entry && entry.buildSettings;
      // Only the app target's configs carry a bundle id — skip Pods/comment nodes.
      if (buildSettings && buildSettings.PRODUCT_BUNDLE_IDENTIFIER !== undefined) {
        buildSettings.DEVELOPMENT_TEAM = APPLE_TEAM_ID;
        buildSettings.CODE_SIGN_STYLE = 'Automatic';
      }
    }
    return cfg;
  });
};
