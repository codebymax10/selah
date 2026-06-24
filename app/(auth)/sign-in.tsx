import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useColorScheme,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { NativeTabBar } from '@/modules/liquid-glass';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = { duration: 640, easing: Easing.out(Easing.cubic) };

export default function SignInScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signInWithApple, signInWithGoogle } = useAuth();
  const { continueAsGuest } = useGate();

  const [pending, setPending] = useState<null | 'apple' | 'google' | 'guest'>(null);
  const [error, setError] = useState<string | null>(null);

  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);

  useEffect(() => {
    // Keep the persistent native tab bar hidden on the signed-out gate.
    if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
  }, []);

  useEffect(() => {
    a0.value = withDelay(60, withTiming(1, EASE));
    a1.value = withDelay(220, withTiming(1, EASE));
    a2.value = withDelay(360, withTiming(1, EASE));
  }, [a0, a1, a2]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 12 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 16 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value }));

  async function handle(provider: 'apple' | 'google') {
    if (pending) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setError(null);
    setPending(provider);
    try {
      if (provider === 'apple') await signInWithApple();
      else await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setPending(null);
    }
  }

  // Guest mode starts a Supabase anonymous session for server-side AI quotas and
  // later account linking. Personal app data remains device-local.
  async function handleGuest() {
    if (pending) return;
    Haptics.selectionAsync();
    setError(null);
    setPending('guest');
    try {
      await continueAsGuest();
      // On success the gate routes to the tabs as this screen unmounts.
    } catch (e) {
      // Surface the real reason — most often "Anonymous sign-ins are disabled"
      // until the Supabase dashboard toggle is on.
      setError(e instanceof Error ? e.message : 'Could not continue as guest. Check your connection and try again.');
      setPending(null);
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#151515', '#101112', '#0A0B0D']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.bgOverlay }]} />
        </>
      )}

      <View style={[styles.content, { paddingTop: insets.top + 96, paddingBottom: insets.bottom + 40 }]}>
        {/* Masthead */}
        <Animated.View style={[styles.hero, s0]}>
          <View style={styles.datelineRow}>
            <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.dateline, { color: p.ink4 }]}>SELAH</Text>
          </View>
          <Text style={[styles.title, { color: p.ink }]}>
            A quiet place to{'\n'}read and return.
          </Text>
          <Text style={[styles.subtitle, { color: p.ink2 }]}>
            Sign in to keep your reading, highlights, and reflections with you.
          </Text>
        </Animated.View>

        <View style={styles.spacer} />

        {/* Sign-in options */}
        <Animated.View style={[styles.actions, s1]}>
          {/* Native Apple sign-in is iOS-only — hide the button elsewhere. */}
          {Platform.OS === 'ios' && (
            <ProviderButton
              label="Continue with Apple"
              loading={pending === 'apple'}
              disabled={pending !== null}
              onPress={() => handle('apple')}
              p={p}
              featured
            />
          )}
          <ProviderButton
            label="Continue with Google"
            loading={pending === 'google'}
            disabled={pending !== null}
            onPress={() => handle('google')}
            p={p}
          />

          {error && <Text style={[styles.error, { color: p.accent }]}>{error}</Text>}

          <Pressable
            onPress={handleGuest}
            disabled={pending !== null}
            hitSlop={8}
            style={({ pressed }) => [styles.guest, { opacity: pending ? 0.4 : pressed ? 0.5 : 1 }]}
          >
            <Text style={[styles.guestText, { color: p.ink4 }]}>
              {pending === 'guest' ? 'One moment…' : 'Continue as guest'}
            </Text>
          </Pressable>
        </Animated.View>

        <Animated.Text style={[styles.legal, { color: p.ink4 }, s2]}>
          By continuing you agree to our{' '}
          <Text style={[styles.legalLink, { color: p.ink2 }]} onPress={() => router.push('/legal/terms')}>
            Terms
          </Text>
          {' '}and{' '}
          <Text style={[styles.legalLink, { color: p.ink2 }]} onPress={() => router.push('/legal/privacy')}>
            Privacy Policy
          </Text>
          .
        </Animated.Text>
      </View>
    </View>
  );
}

function ProviderButton({
  label,
  loading,
  disabled,
  onPress,
  p,
  featured,
}: {
  label: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
  p: (typeof palette)[keyof typeof palette];
  featured?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        featured
          ? { backgroundColor: p.accentTint, borderColor: p.accentBorder }
          : { backgroundColor: 'transparent', borderColor: p.cardBorder },
        { opacity: disabled && !loading ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={p.accent} />
      ) : (
        <Text style={[styles.btnText, { color: featured ? p.accent : p.ink2 }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    bgOverlay: 'rgba(252, 247, 240, 0.30)',
    cardBorder: 'rgba(74, 52, 32, 0.14)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink4: '#A99888',
    accent: '#B5622E',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.22)',
  },
  dark: {
    bg: '#0A0B0D',
    bgOverlay: 'transparent',
    cardBorder: 'rgba(255, 255, 255, 0.12)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink4: '#74716B',
    accent: '#CE7B45',
    accentTint: 'rgba(206, 123, 69, 0.14)',
    accentBorder: 'rgba(206, 123, 69, 0.28)',
  },
} as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 28 },
  hero: { paddingHorizontal: 2 },
  datelineRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 22 },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1 },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 3 },
  title: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 36,
    lineHeight: 46,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  subtitle: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 27,
    letterSpacing: 0.1,
    marginTop: 18,
  },
  spacer: { flex: 1 },
  actions: { gap: 12 },
  btn: {
    height: 56,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontFamily: 'Newsreader_400Regular', fontSize: 17, letterSpacing: 0.2 },
  guest: { alignSelf: 'center', paddingVertical: 6, marginTop: 6 },
  guestText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, letterSpacing: 0.2 },
  error: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  legal: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 12,
  },
  legalLink: {
    fontFamily: 'Newsreader_500Medium_Italic',
    textDecorationLine: 'underline',
  },
});
