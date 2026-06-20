import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '@/lib/AuthContext';
import { subscribeAccountUpsell } from '@/lib/accountUpsell';

// The single, app-wide "create a free account" prompt. It listens on the
// accountUpsell channel, so anything (including the AI proxy in lib/) can raise
// it without wiring a callback through every screen. Shown when a guest reaches
// the free taste limit of an AI feature; creating the account links the guest's
// anonymous session in place, so their journey and library carry over.
export function AccountUpsellModal() {
  const { isGuest, createAccount } = useAuth();
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeAccountUpsell(() => {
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

  async function onCreate() {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const ok = await createAccount('google');
      if (ok) setVisible(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setPending(false);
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
          <Text style={styles.body}>
            You’ve reached the end of your free preview. While Selah is getting started,
            a free account unlocks unlimited explanations, journeys, and prayers, with
            your library synced across your devices — free for now, as a thank-you for
            being here early.
          </Text>

          <Pressable
            onPress={onCreate}
            disabled={pending}
            style={({ pressed }) => [styles.cta, { opacity: pending ? 0.6 : pressed ? 0.6 : 1 }]}
          >
            {pending ? (
              <ActivityIndicator size="small" color="#B5622E" />
            ) : (
              <>
                <Text style={styles.ctaText}>Create a free account</Text>
                <Text style={styles.ctaArrow}>→</Text>
              </>
            )}
          </Pressable>

          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable onPress={dismiss} disabled={pending} hitSlop={8} style={styles.later}>
            <Text style={styles.laterText}>Maybe later</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 8, 0.34)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    backgroundColor: '#FBF7F1',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 18,
    shadowColor: '#3A2716',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 12,
  },
  datelineRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 16 },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1, backgroundColor: '#B5622E' },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4, color: '#A99888' },
  title: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: '#33241A',
    includeFontPadding: false,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 25,
    color: '#5A4B3B',
    marginTop: 14,
  },
  // Home-screen button language: soft terracotta-tint fill, terracotta hairline,
  // terracotta text + arrow (matches the home "Reflect on this →" CTA).
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(181, 98, 46, 0.10)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(181, 98, 46, 0.30)',
    marginTop: 24,
  },
  ctaText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.2,
    color: '#B5622E',
    includeFontPadding: false,
  },
  ctaArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    color: '#B5622E',
    includeFontPadding: false,
  },
  error: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: '#B5622E',
    marginTop: 14,
  },
  later: { alignSelf: 'center', paddingVertical: 10, marginTop: 6 },
  laterText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, color: '#A99888' },
});
