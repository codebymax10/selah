import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/AuthContext';
import { subscribeAccountUpsell } from '@/lib/accountUpsell';
import { track } from '@/lib/analytics';
import WrapText from '@/components/WrapText';

// The single, app-wide "create a free account" prompt. It listens on the
// accountUpsell channel, so anything (including the AI proxy in lib/) can raise
// it without wiring a callback through every screen. Shown when a guest reaches
// the free taste limit of an AI feature. New identities link in place; returning
// accounts use the explicit conflict-safe migration flow.

type Pal = {
  overlay: string;
  sheet: string;
  shadow: string;
  tick: string;
  dateline: string;
  ink: string;
  ink2: string;
  accent: string;
  ctaFill: string;
  ctaBorder: string;
  ctaSecondaryFill: string;
  ctaSecondaryBorder: string;
  muted: string;
};

const PAL: Record<'light' | 'dark', Pal> = {
  light: {
    overlay: 'rgba(20, 14, 8, 0.34)',
    sheet: '#FBF7F1',
    shadow: '#3A2716',
    tick: '#B5622E',
    dateline: '#A99888',
    ink: '#33241A',
    ink2: '#5A4B3B',
    accent: '#B5622E',
    ctaFill: 'rgba(181, 98, 46, 0.10)',
    ctaBorder: 'rgba(181, 98, 46, 0.30)',
    ctaSecondaryFill: 'rgba(120, 92, 60, 0.05)',
    ctaSecondaryBorder: 'rgba(74, 52, 32, 0.12)',
    muted: '#A99888',
  },
  dark: {
    overlay: 'rgba(0, 0, 0, 0.6)',
    sheet: '#262523',
    shadow: '#000000',
    tick: '#D89B66',
    dateline: '#C9C5BD',
    ink: '#F7F2E8',
    ink2: '#E6E3DD',
    accent: '#E0A672',
    ctaFill: 'rgba(255, 255, 255, 0.06)',
    ctaBorder: 'rgba(216, 155, 102, 0.36)',
    ctaSecondaryFill: 'rgba(255, 255, 255, 0.05)',
    ctaSecondaryBorder: 'rgba(255, 255, 255, 0.17)',
    muted: '#C9C5BD',
  },
};

export function AccountUpsellModal() {
  const scheme = useColorScheme() ?? 'light';
  const c = PAL[scheme];
  const styles = STYLES[scheme];
  const { isGuest, createAccount, mergeGuestIntoExistingAccount, signInToExistingAccount } =
    useAuth();
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState<'apple' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeAccountUpsell(feature => {
        // A soft tap-on-the-shoulder as the gate rises — marks the moment without alarm.
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        track('upsell_shown', { feature });
        setError(null);
        setVisible(true);
      }),
    [],
  );

  // Once they're no longer a guest (link/sign-in succeeded), close automatically.
  useEffect(() => {
    if (!isGuest) setVisible(false);
  }, [isGuest]);

  function dismiss() {
    if (pending) return;
    setVisible(false);
  }

  async function runExistingAccountMerge(provider: 'apple' | 'google') {
    if (pending) return;
    setError(null);
    setPending(provider);
    try {
      const ok = await mergeGuestIntoExistingAccount(provider);
      if (ok) setVisible(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not merge your guest progress.');
    } finally {
      setPending(null);
    }
  }

  async function runSignInWithoutMerge(provider: 'apple' | 'google') {
    if (pending) return;
    setError(null);
    setPending(provider);
    try {
      const ok = await signInToExistingAccount(provider);
      if (ok) setVisible(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in. Please try again.');
    } finally {
      setPending(null);
    }
  }

  function confirmExistingAccountMerge(provider: 'apple' | 'google') {
    Alert.alert(
      'You already have an account',
      'Your highlighted verses, notes, and saved insights will be added to this account, and its current reading plan won’t be replaced. Add them, or sign in without them?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add my saved items',
          onPress: () => { runExistingAccountMerge(provider); },
        },
        {
          text: 'Sign in without them',
          style: 'destructive',
          onPress: () => { runSignInWithoutMerge(provider); },
        },
      ],
    );
  }

  async function onCreate(provider: 'apple' | 'google') {
    if (pending) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setError(null);
    setPending(provider);
    try {
      const result = await createAccount(provider);
      if (result.status === 'success') setVisible(false);
      if (result.status === 'existing-account') {
        confirmExistingAccountMerge(result.provider);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setPending(null);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <Pressable style={styles.overlay} onPress={dismiss}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.datelineRow}>
            <View style={styles.datelineTick} />
            <Text style={styles.dateline}>SELAH</Text>
          </View>

          <Text style={styles.title}>Free during launch</Text>
          <WrapText
            text="You’ve reached the end of your free preview. While Selah is getting started, a free account unlocks unlimited explanations, journeys, and prayers, with your library synced across your devices — free for now, as a thank-you for being here early."
            style={styles.body}
          />

          <View style={styles.actions}>
            {/* Native Apple sheet can't link to a guest — upgrade goes through the
                web OAuth link flow (createAccount), so Apple shows on iOS only. */}
            {Platform.OS === 'ios' && (
              <Pressable
                onPress={() => onCreate('apple')}
                disabled={pending !== null}
                style={({ pressed }) => [
                  styles.cta,
                  { opacity: pending && pending !== 'apple' ? 0.45 : pressed ? 0.6 : 1 },
                ]}
              >
                {pending === 'apple' ? (
                  <SelahSpinner size={20} color={c.accent} />
                ) : (
                  <>
                    <Ionicons name="logo-apple" size={18} color={c.accent} />
                    <Text style={styles.ctaText}>Continue with Apple</Text>
                  </>
                )}
              </Pressable>
            )}
            <Pressable
              onPress={() => onCreate('google')}
              disabled={pending !== null}
              style={({ pressed }) => [
                styles.ctaSecondary,
                { opacity: pending && pending !== 'google' ? 0.45 : pressed ? 0.6 : 1 },
              ]}
            >
              {pending === 'google' ? (
                <SelahSpinner size={20} color={c.ink2} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={18} color={c.ink2} />
                  <Text style={styles.ctaSecondaryText}>Continue with Google</Text>
                </>
              )}
            </Pressable>
          </View>

          {error && <WrapText text={error} style={styles.error} />}

          <Pressable onPress={dismiss} disabled={pending !== null} hitSlop={8} style={styles.later}>
            <Text style={styles.laterText}>Maybe later</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: Pal) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: c.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    backgroundColor: c.sheet,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 18,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 12,
  },
  datelineRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 16 },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1, backgroundColor: c.tick },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4, color: c.dateline },
  title: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: c.ink,
    includeFontPadding: false,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 25,
    color: c.ink2,
    marginTop: 14,
  },
  actions: { marginTop: 24, gap: 10 },
  // Apple = featured terracotta-tint fill; Google = quieter neutral fill below it.
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 26,
    backgroundColor: c.ctaFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.ctaBorder,
  },
  ctaSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 26,
    backgroundColor: c.ctaSecondaryFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.ctaSecondaryBorder,
  },
  ctaText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.2,
    color: c.accent,
    includeFontPadding: false,
  },
  ctaSecondaryText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.2,
    color: c.ink2,
    includeFontPadding: false,
  },
  error: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: c.accent,
    marginTop: 14,
  },
  later: { alignSelf: 'center', paddingVertical: 10, marginTop: 6 },
  laterText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, color: c.dateline },
});

const STYLES = { light: makeStyles(PAL.light), dark: makeStyles(PAL.dark) };
