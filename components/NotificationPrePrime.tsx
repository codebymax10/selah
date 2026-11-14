import { Modal, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { track } from '@/lib/analytics';
import { useNotificationPreference } from '@/lib/useNotificationPreference';
import { requestNotificationPermission } from '@/lib/notifications/scheduler';
import { markPrimePromptDeclined } from '@/lib/notifications/primePrompt';
import WrapText from '@/components/WrapText';

// Presented once by the app-wide host after a meaningful action.
type Pal = {
  backdrop: string;
  card: string;
  shadow: string;
  glow: string;
  glowIcon: string;
  ink: string;
  ink2: string;
  primary: string;
  onPrimary: string;
  muted: string;
};

const PAL: Record<'light' | 'dark', Pal> = {
  light: {
    backdrop: 'rgba(26, 24, 20, 0.38)',
    card: '#FBF7F0',
    shadow: '#1A1814',
    glow: '#F0E6D8',
    glowIcon: '#C4834A',
    ink: '#33241A',
    ink2: '#83715F',
    primary: '#C4834A',
    onPrimary: '#FBF7F0',
    muted: '#A99888',
  },
  dark: {
    backdrop: 'rgba(0, 0, 0, 0.6)',
    card: '#262523',
    shadow: '#000000',
    glow: '#2B2721',
    glowIcon: '#E8B379',
    ink: '#F7F2E8',
    ink2: '#C9C5BD',
    primary: '#EFE4D2',
    onPrimary: '#2A1B10',
    muted: '#B8B3AB',
  },
};

export default function NotificationPrePrime({ visible, moment, onShow, onClose }: {
  visible: boolean;
  /** Right after a sealed day the ask is about keeping the streak. */
  moment?: string | null;
  onShow: () => void;
  onClose: () => void;
}) {
  const afterSeal = moment === 'journey_day_completed';
  const scheme = useColorScheme() ?? 'light';
  const c = PAL[scheme];
  const styles = STYLES[scheme];
  const [, setPreference] = useNotificationPreference();

  function close(enable: boolean) {
    Haptics.selectionAsync();
    onClose();
    if (!enable) {
      void markPrimePromptDeclined();
      return;
    }
    requestNotificationPermission().then(granted => {
      track('notification_optin', { granted, source: 'pre_prime' });
      if (granted) setPreference('daily');
    }).catch(() => {});
  }

  if (!visible) return null;

  return (
    <Modal visible onShow={onShow} transparent animationType="fade" onRequestClose={() => close(false)}>
      <Pressable style={styles.backdrop} onPress={() => close(false)}>
        {/* Stop propagation so taps on the card don't dismiss it. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.glow}>
            <Ionicons name="sunny-outline" size={28} color={c.glowIcon} />
          </View>

          <Text style={styles.title}>{afterSeal ? 'Keep your streak going' : 'A verse each morning'}</Text>
          <WrapText
            text={afterSeal
              ? 'Your next chapter each morning, and one gentle nudge in the evening if you haven’t read yet.'
              : 'A curated verse to sit with — sometimes one you’ve saved yourself — and a gentle nudge to stay with your reading plan.'}
            style={styles.body}
          />

          <Pressable
            style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.9 : 1 }]}
            onPress={() => close(true)}
          >
            <Text style={styles.primaryLabel}>{afterSeal ? 'Yes, remind me' : 'Yes, each morning'}</Text>
          </Pressable>

          <Pressable style={styles.secondary} onPress={() => close(false)} hitSlop={8}>
            <Text style={styles.secondaryLabel}>Not now</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: Pal) =>
  StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: c.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: c.card,
    borderRadius: 28,
    paddingTop: 32,
    paddingBottom: 20,
    paddingHorizontal: 28,
    alignItems: 'center',
    shadowColor: c.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  glow: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: c.glow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  title: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: c.ink,
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: c.ink2,
    textAlign: 'center',
    marginBottom: 26,
  },
  primary: {
    alignSelf: 'stretch',
    backgroundColor: c.primary,
    paddingVertical: 15,
    borderRadius: 100,
    alignItems: 'center',
  },
  primaryLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    color: c.onPrimary,
    letterSpacing: 0.2,
  },
  secondary: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryLabel: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    color: c.muted,
    letterSpacing: 0.2,
  },
});

const STYLES = { light: makeStyles(PAL.light), dark: makeStyles(PAL.dark) };
