import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Image } from 'expo-image';

const BACKGROUND_TEXTURE = require('../assets/images/home-parchment-bg.png');

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.30)',
    accent: '#B5622E',
    ink: '#A99888',
  },
  // By lamplight: flat deep espresso (no parchment texture — paper grain reads
  // as a rendering artifact on a dark ground), dim gilt rules, low warm ink.
  dark: {
    bg: '#151312',
    overlay: 'transparent',
    accent: 'rgba(224, 184, 119, 0.70)',
    ink: '#A5A199',
  },
} as const;

// The app's single quiet loading surface: the same cream parchment as Home and
// the sign-in screen, with the centered SELAH wordmark. Used everywhere the app
// would otherwise show a bare white blank — the cold-launch font gate, the
// auth/gate resolve, and (via ScopeTransitionVeil) the account data swap — so
// every "settling" moment reads as one intentional screen rather than nothing.
//
// showMark defaults on. Pass showMark={false} for the pre-font-load instant,
// where the custom serif isn't ready yet and the word would fall back to the
// system font (breaking the serif design) — there we show just the parchment.
//
// `scheme` pins the surface to one theme regardless of the live color scheme —
// the veils use it so the app's light-lock engaging or lifting underneath them
// (sign-in → tabs, sign-out → sign-in) reads as their fade into the destination
// rather than an instant flip while they are opaque.
export default function SelahLoadingScreen({
  showMark = true,
  scheme: pinned,
}: {
  showMark?: boolean;
  scheme?: 'light' | 'dark';
}) {
  const live = useColorScheme() ?? 'light';
  const scheme = pinned ?? live;
  const p = palette[scheme];
  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'light' && (
        <Image
          source={BACKGROUND_TEXTURE}
          contentFit="cover"
          style={StyleSheet.absoluteFillObject}
          transition={0}
        />
      )}
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.overlay }]} />
      {showMark && (
        <View style={styles.center}>
          <View style={styles.masthead}>
            <View style={[styles.rule, { backgroundColor: p.accent }]} />
            <Text style={[styles.word, { color: p.ink }]}>SELAH</Text>
            <View style={[styles.rule, { backgroundColor: p.accent }]} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  masthead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  rule: { width: 22, height: 1 },
  word: { fontFamily: 'Newsreader_500Medium', fontSize: 13, letterSpacing: 4.5 },
});
