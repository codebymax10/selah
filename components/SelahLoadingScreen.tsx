import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';

const BACKGROUND_TEXTURE = require('../assets/images/home-parchment-bg.png');

const BG = '#F5EFE5';
const OVERLAY = 'rgba(252, 247, 240, 0.30)';
const ACCENT = '#B5622E';
const INK = '#A99888';

// The app's single quiet loading surface: the same cream parchment as Home and
// the sign-in screen, with the centered SELAH wordmark. Used everywhere the app
// would otherwise show a bare white blank — the cold-launch font gate, the
// auth/gate resolve, and (via ScopeTransitionVeil) the account data swap — so
// every "settling" moment reads as one intentional screen rather than nothing.
//
// showMark defaults on. Pass showMark={false} for the pre-font-load instant,
// where the custom serif isn't ready yet and the word would fall back to the
// system font (breaking the serif design) — there we show just the parchment.
export default function SelahLoadingScreen({ showMark = true }: { showMark?: boolean }) {
  return (
    <View style={styles.root}>
      <Image
        source={BACKGROUND_TEXTURE}
        contentFit="cover"
        style={StyleSheet.absoluteFillObject}
        transition={0}
      />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: OVERLAY }]} />
      {showMark && (
        <View style={styles.center}>
          <View style={styles.masthead}>
            <View style={styles.rule} />
            <Text style={styles.word}>SELAH</Text>
            <View style={styles.rule} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  masthead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  rule: { width: 22, height: 1, backgroundColor: ACCENT },
  word: { fontFamily: 'Newsreader_500Medium', fontSize: 13, letterSpacing: 4.5, color: INK },
});
