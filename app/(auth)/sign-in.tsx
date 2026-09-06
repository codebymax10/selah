import { useEffect, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import { useSafeInsets } from '@/lib/useSafeInsets';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import WrapText from '@/components/WrapText';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/constants/legalUrls';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { NativeTabBar } from '@/modules/liquid-glass';
import { setPersonProperties, track } from '@/lib/analytics';

// Buttons follow the reader's text size up to this cap; the box grows with
// the label (minHeight, not height) so nothing clips.
const BUTTON_FONT_SCALE_MAX = 2;

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = { duration: 560, easing: Easing.out(Easing.cubic) };

// Mirrors the onboarding "Path ready" step (app/onboarding.tsx, step 6) so the
// signed-out gate and onboarding present one consistent sign-in surface. Only
// the copy differs — and unlike onboarding, this screen never calls
// completeOnboarding(): a returning user is already onboarded, so a successful
// sign-in simply lets the gate route to /(tabs) as this screen unmounts.
export default function SignInScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();
  const {
    signInWithApple,
    signInWithGoogle,
    beginAuthHandoff,
    completeAuthHandoff,
  } = useAuth();
  const { continueAsGuest } = useGate();

  const [pending, setPending] = useState<null | 'apple' | 'google' | 'guest'>(null);
  const [error, setError] = useState<string | null>(null);
  const authDisabled = pending !== null;

  const entry = useSharedValue(0);
  const actions = useSharedValue(0);

  useEffect(() => {
    // Keep the persistent native tab bar hidden on the signed-out gate.
    if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
  }, []);

  useEffect(() => {
    entry.value = withDelay(60, withTiming(1, EASE));
    actions.value = withDelay(240, withTiming(1, EASE));
  }, [entry, actions]);

  const entryStyle = useAnimatedStyle(() => ({
    opacity: entry.value,
    transform: [{ translateY: (1 - entry.value) * 14 }],
  }));
  const actionsStyle = useAnimatedStyle(() => ({
    opacity: actions.value,
    transform: [{ translateY: (1 - actions.value) * 12 }],
  }));

  async function handleProvider(provider: 'apple' | 'google') {
    if (authDisabled) return;
    let continueHandoff = false;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setError(null);
    setPending(provider);
    try {
      const signedIn = provider === 'apple' ? await signInWithApple() : await signInWithGoogle();
      // false = the user dismissed the sheet/browser — not a sign-in.
      if (signedIn) {
        // Android covers a successful OAuth return natively before React
        // resumes. Promote that cover to the persistent React veil while the
        // account scope and Home settle. A cancelled provider stays here.
        beginAuthHandoff();
        track('user_signed_in', { provider });
        setPersonProperties({ auth_provider: provider });
        continueHandoff = true;
      }
      // On success the gate routes to the tabs as this screen unmounts.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      if (!continueHandoff) completeAuthHandoff();
      setPending(null);
    }
  }

  // Guest mode starts a Supabase anonymous session for server-side AI quotas and
  // later account linking. Personal app data remains device-local.
  async function handleGuest() {
    if (authDisabled) return;
    let continueHandoff = false;
    Haptics.selectionAsync();
    setError(null);
    setPending('guest');
    try {
      beginAuthHandoff();
      await continueAsGuest();
      track('guest_session_started', { screen: 'sign_in' });
      continueHandoff = true;
      // On success the gate routes to the tabs as this screen unmounts.
    } catch (e) {
      // Surface the real reason — most often "Anonymous sign-ins are disabled"
      // until the Supabase dashboard toggle is on.
      setError(e instanceof Error ? e.message : 'Could not continue as guest. Check your connection and try again.');
      setPending(null);
    } finally {
      if (!continueHandoff) completeAuthHandoff();
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#171513', '#151312', '#121110']}
          locations={[0, 0.46, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.overlay }]} />
        </>
      )}

      <View style={[styles.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}>
        <Animated.View style={[styles.hero, entryStyle]}>
          <View style={styles.datelineRow}>
            <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.dateline, { color: p.ink4 }]}>SELAH</Text>
          </View>
          <WrapText text="Welcome back." style={[styles.title, { color: p.ink }]} />
          <WrapText
            text="Sign in to pick up your readings, highlights, and reflections — right where you left off."
            style={[styles.lead, { color: p.ink2 }]}
          />
        </Animated.View>

        <Animated.View style={[styles.authActions, actionsStyle]}>
          {/* Native Apple sign-in is iOS-only — hide the button elsewhere. */}
          {Platform.OS === 'ios' && (
            <AuthButton
              label="Continue with Apple"
              icon="logo-apple"
              loading={pending === 'apple'}
              disabled={authDisabled}
              onPress={() => handleProvider('apple')}
              p={p}
              featured
            />
          )}
          <AuthButton
            label="Continue with Google"
            icon="logo-google"
            loading={pending === 'google'}
            disabled={authDisabled}
            onPress={() => handleProvider('google')}
            p={p}
          />

          {error && <WrapText text={error} style={[styles.authError, { color: p.accent }]} />}

          <Pressable
            onPress={handleGuest}
            disabled={authDisabled}
            hitSlop={8}
            style={({ pressed }) => [styles.guestLink, { opacity: authDisabled ? 0.4 : pressed ? 0.55 : 1 }]}
          >
            {pending === 'guest' ? (
              <SelahSpinner size={20} color={p.ink4} />
            ) : (
              <WrapText text="Continue as guest" style={[styles.guestText, { color: p.ink4 }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
            )}
          </Pressable>
        </Animated.View>
      </View>

      <View style={[styles.legalFooter, { paddingBottom: insets.bottom + 20 }]}>
        <WrapText
          style={[styles.legal, { color: p.ink4 }]}
          segments={[
            { text: 'By continuing you agree to our ' },
            {
              text: 'Terms',
              style: [styles.legalLink, { color: p.ink3 }],
              onPress: () => Linking.openURL(TERMS_OF_USE_URL).catch(() => {}),
            },
            { text: ' and ' },
            {
              text: 'Privacy Policy',
              style: [styles.legalLink, { color: p.ink3 }],
              onPress: () => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {}),
            },
            { text: '.' },
          ]}
        />
      </View>
    </View>
  );
}

function AuthButton({
  label,
  icon,
  loading,
  disabled,
  onPress,
  p,
  featured,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
  p: Pal;
  featured?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.authButton,
        featured
          ? { backgroundColor: p.accentTint, borderColor: p.accentBorder }
          : { backgroundColor: p.cardFill, borderColor: p.cardBorder },
        { opacity: disabled && !loading ? 0.5 : pressed ? 0.72 : 1 },
      ]}
    >
      {loading ? (
        <SelahSpinner size={20} color={p.accent} />
      ) : (
        <>
          <Ionicons name={icon} size={18} color={featured ? p.accent : p.ink2} />
          <WrapText text={label} style={[styles.authButtonText, { color: featured ? p.accent : p.ink2 }]} maxFontSizeMultiplier={BUTTON_FONT_SCALE_MAX} />
        </>
      )}
    </Pressable>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    overlay: 'rgba(252, 247, 240, 0.32)',
    cardFill: 'rgba(255, 251, 244, 0.50)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.30)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
  },
  dark: {
    bg: '#151312',
    overlay: 'transparent',
    cardFill: 'rgba(255, 255, 255, 0.09)',
    cardBorder: 'rgba(255, 255, 255, 0.17)',
    accentTint: 'rgba(255, 255, 255, 0.06)',
    accentBorder: 'rgba(216, 155, 102, 0.38)',
    ink: '#F6F4F0',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    accent: '#E0A672',
  },
} as const;

type Pal = (typeof palette)[keyof typeof palette];

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hero: { alignSelf: 'stretch', alignItems: 'center' },
  datelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginBottom: 22,
  },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1 },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  title: {
    fontFamily: 'Newsreader_300Light',
    textAlign: 'center',
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -0.8,
    includeFontPadding: false,
    // Definite width for the WrapText row (see WrapText caution).
    alignSelf: 'stretch',
  },
  lead: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 28,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 4,
  },
  authActions: {
    alignSelf: 'stretch',
    gap: 11,
    marginTop: 40,
  },
  authButton: {
    minHeight: 54,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  authButtonText: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 21,
    letterSpacing: 0.1,
    includeFontPadding: false,
    flexShrink: 1,
    textAlign: 'center',
  },
  guestLink: {
    alignSelf: 'stretch',
    minHeight: 30,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestText: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
    textAlign: 'center',
  },
  authError: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 2,
  },
  legalFooter: {
    paddingHorizontal: 28,
    paddingTop: 12,
    alignItems: 'center',
  },
  legal: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 360,
  },
  legalLink: {
    fontFamily: 'Newsreader_500Medium_Italic',
    textDecorationLine: 'underline',
  },
});
