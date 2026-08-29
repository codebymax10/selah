import { Image, StyleSheet, useColorScheme, View } from 'react-native';
import { Colors } from '@/constants/Colors';

const SPLASH_MARK = require('../assets/images/splash-icon.png');

// React-side twin of the native splash. Android can uncover the React root
// while fonts, auth, storage scope, or the first redirect are still settling.
// Every cold-launch fallback renders this exact surface, so crossing that
// boundary cannot reveal a black frame or a different loading treatment.
//
// `scheme` pins the surface to one theme (LaunchCover freezes its boot guess so
// a wrong guess cross-fades into the first screen instead of snapping).
export default function SelahLaunchScreen({ scheme: pinned }: { scheme?: 'light' | 'dark' } = {}) {
  const live = useColorScheme() ?? 'light';
  const scheme = pinned ?? live;
  return (
    <View style={[styles.root, { backgroundColor: Colors[scheme].launchBackground }]}>
      <Image source={SPLASH_MARK} resizeMode="contain" fadeDuration={0} style={styles.mark} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Matches app.json's 200dp native splash image width.
  mark: { width: 200, height: 200 },
});
