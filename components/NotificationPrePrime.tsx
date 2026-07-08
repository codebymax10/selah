import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { track } from '@/lib/analytics';
import { useLibrary } from '@/lib/useLibrary';
import { useJourney } from '@/lib/useJourney';
import { useNotificationPreference } from '@/lib/useNotificationPreference';
import { requestNotificationPermission } from '@/lib/notifications/scheduler';
import { hasSeenPrimePrompt, markPrimePromptSeen } from '@/lib/notifications/primePrompt';
import WrapText from '@/components/WrapText';

// The warm invitation that turns a download into a daily reader. Shown ONCE, and
// only after the reader has invested something (a first highlight, or a finished
// journey day) — never cold on launch. Accepting it pre-primes the OS permission
// dialog so an early, irreversible "Don't Allow" is far less likely.
export default function NotificationPrePrime() {
  const { highlights } = useLibrary();
  const { active: journey } = useJourney();
  const [preference, setPreference] = useNotificationPreference();
  const [visible, setVisible] = useState(false);

  // A value moment: they've saved a verse, or completed a day of a journey.
  const hasInvested =
    highlights.length > 0 || (!!journey && journey.days.some(d => d.completed));

  useEffect(() => {
    if (preference !== 'off' || !hasInvested) return;
    let cancelled = false;
    (async () => {
      if (await hasSeenPrimePrompt()) return;
      if (!cancelled) setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [preference, hasInvested]);

  function close(enable: boolean) {
    Haptics.selectionAsync();
    markPrimePromptSeen();
    setVisible(false);
    if (!enable) return;
    requestNotificationPermission().then(granted => {
      track('notification_optin', { granted, source: 'pre_prime' });
      if (granted) setPreference('daily');
    });
  }

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(false)}>
      <Pressable style={styles.backdrop} onPress={() => close(false)}>
        {/* Stop propagation so taps on the card don't dismiss it. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.glow}>
            <Ionicons name="sunny-outline" size={28} color="#C4834A" />
          </View>

          <Text style={styles.title}>A verse each morning</Text>
          <WrapText
            text="A curated verse to sit with — sometimes one you’ve saved yourself — and a gentle nudge to stay with your reading plan."
            style={styles.body}
          />

          <Pressable
            style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.9 : 1 }]}
            onPress={() => close(true)}
          >
            <Text style={styles.primaryLabel}>Yes, each morning</Text>
          </Pressable>

          <Pressable style={styles.secondary} onPress={() => close(false)} hitSlop={8}>
            <Text style={styles.secondaryLabel}>Not now</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 24, 20, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FBF7F0',
    borderRadius: 28,
    paddingTop: 32,
    paddingBottom: 20,
    paddingHorizontal: 28,
    alignItems: 'center',
    shadowColor: '#1A1814',
    shadowOpacity: 0.18,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  glow: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F0E6D8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  title: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: '#33241A',
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: '#83715F',
    textAlign: 'center',
    marginBottom: 26,
  },
  primary: {
    alignSelf: 'stretch',
    backgroundColor: '#C4834A',
    paddingVertical: 15,
    borderRadius: 100,
    alignItems: 'center',
  },
  primaryLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    color: '#FBF7F0',
    letterSpacing: 0.2,
  },
  secondary: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryLabel: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    color: '#A99888',
    letterSpacing: 0.2,
  },
});
