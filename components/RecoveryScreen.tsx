import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { NativeLaunchScreen } from '@/modules/liquid-glass';
import WrapText from './WrapText';

// The app's single recovery surface: the same cream parchment as the loading
// screen, one plain sentence, one terracotta way forward. Used by the router
// ErrorBoundary (a render-time crash) and by LocalDataScopeGate (the local data
// namespace failed to activate at boot).
//
// Mounting it always uncovers the native launch screen. Both callers can appear
// while the splash is still held, and a recovery screen nobody can see is the
// same dead launch it exists to prevent.
export default function RecoveryScreen({
  title,
  body,
  actionLabel = 'Try again',
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction: () => void;
}) {
  useEffect(() => {
    NativeLaunchScreen.hide();
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.kicker}>SELAH</Text>
        <WrapText text={title} style={styles.title} />
        <WrapText text={body} style={styles.body} />
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.buttonLabel}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5EFE5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  // WrapText needs a definite width to wrap into (see WrapText's caution): this
  // card is a content-sized centered column, so the copy stretches and centers
  // itself rather than being measured single-line.
  card: { alignItems: 'center', width: '100%', maxWidth: 360 },
  kicker: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 3,
    color: '#A99888',
    marginBottom: 18,
  },
  title: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: '#33241A',
    textAlign: 'center',
    alignSelf: 'stretch',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: '#83715F',
    textAlign: 'center',
    alignSelf: 'stretch',
    marginBottom: 28,
  },
  button: {
    backgroundColor: '#C4834A',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 100,
  },
  buttonLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    color: '#FBF7F0',
    letterSpacing: 0.2,
  },
});
