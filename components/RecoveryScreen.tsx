import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { NativeLaunchScreen } from '@/modules/liquid-glass';
import { releaseLaunchCover } from '@/lib/launchCover';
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
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  // A recovery surface must never sit under a held launch cover or splash.
  useEffect(() => {
    NativeLaunchScreen.hide();
    SplashScreen.hideAsync().catch(() => {});
    releaseLaunchCover();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={styles.card}>
        <Text style={[styles.kicker, { color: p.kicker }]}>SELAH</Text>
        <WrapText text={title} style={[styles.title, { color: p.ink }]} />
        <WrapText text={body} style={[styles.body, { color: p.ink2 }]} />
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [styles.button, { backgroundColor: p.accent, opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={[styles.buttonLabel, { color: p.onAccent }]}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    kicker: '#A99888',
    ink: '#33241A',
    ink2: '#83715F',
    accent: '#C4834A',
    onAccent: '#FBF7F0',
  },
  dark: {
    bg: '#151312',
    kicker: '#B8B3AB',
    ink: '#F7F2E8',
    ink2: '#C9C5BD',
    accent: '#EFE4D2',
    onAccent: '#2A1B10',
  },
} as const;

const styles = StyleSheet.create({
  root: {
    flex: 1,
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
    marginBottom: 18,
  },
  title: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    textAlign: 'center',
    alignSelf: 'stretch',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    alignSelf: 'stretch',
    marginBottom: 28,
  },
  button: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 100,
  },
  buttonLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.2,
  },
});
