const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// The iOS 26 Icon Composer icon (`ios.icon` → AppIcon.icon in app.json) only
// renders as the app icon on iOS 26+. On iOS < 26 the system falls back to the
// legacy AppIcon.appiconset — and when `ios.icon` is a `.icon`, Expo leaves that
// appiconset WITHOUT a PNG (a 1024 slot with no `filename`). The result on any
// pre-26 device/simulator: a blank/default app icon. iOS uses the app icon for
// notifications, so local/push notifications then show the system default icon too.
//
// This plugin copies a flat, opaque 1024 PNG into the appiconset on every prebuild
// so older iOS has a real icon (and correct notification icon). iOS 26+ keeps
// preferring the liquid-glass AppIcon.icon, so nothing is lost on new OSes.
const FALLBACK_ICON = 'assets/images/ios-legacy-icon.png';
const DEST_FILENAME = 'App-Icon-1024x1024@1x.png';

module.exports = function withIosIconFallback(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const { projectRoot, platformProjectRoot, projectName } = cfg.modRequest;
      const appiconset = path.join(
        platformProjectRoot,
        projectName,
        'Images.xcassets',
        'AppIcon.appiconset'
      );

      fs.mkdirSync(appiconset, { recursive: true });
      fs.copyFileSync(
        path.join(projectRoot, FALLBACK_ICON),
        path.join(appiconset, DEST_FILENAME)
      );
      fs.writeFileSync(
        path.join(appiconset, 'Contents.json'),
        JSON.stringify(
          {
            images: [
              {
                filename: DEST_FILENAME,
                idiom: 'universal',
                platform: 'ios',
                size: '1024x1024',
              },
            ],
            info: { version: 1, author: 'expo' },
          },
          null,
          2
        ) + '\n'
      );

      return cfg;
    },
  ]);
};
