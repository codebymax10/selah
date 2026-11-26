import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { track } from '@/lib/analytics';
import { useNotificationPreference } from '@/lib/useNotificationPreference';
import { useNotificationRhythm, type NotificationRhythm } from '@/lib/useNotificationRhythm';
import { requestNotificationPermission, rescheduleNotifications } from '@/lib/notifications/scheduler';
import { markPrimePromptDeclined } from '@/lib/notifications/primePrompt';
import { readLaterTarget, writeReadLater } from '@/lib/notifications/readLaterStore';
import { captureLocalDataOwner } from '@/lib/localDataScope';
import WrapText from '@/components/WrapText';
import type { NotificationValueMoment } from '@/lib/notifications/primePromptEligibility';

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

// The reminder times the reader can pick (the scheduler's rhythms, ±15 min).
const TIMES: { rhythm: NotificationRhythm; label: string; at: string }[] = [
  { rhythm: 'morning', label: 'Morning', at: '8am' },
  { rhythm: 'evening', label: 'Evening', at: '9pm' },
];

export default function NotificationPrePrime({ visible, moment, journeyId, nextHook, reask, onShow, onClose }: {
  visible: boolean;
  /** Right after a sealed day the ask is about keeping the streak; after
   *  leaving Day 1 unfinished it offers to save the reader's place. */
  moment?: NotificationValueMoment | null;
  /** The active journey, for the save-your-place reminder. */
  journeyId?: string | null;
  /** Tomorrow's hook on the active plan: after a seal the ask names it. */
  nextHook?: string | null;
  /** This showing is the one re-ask. */
  reask?: boolean;
  onShow: () => void;
  onClose: () => void;
}) {
  const afterSeal = moment === 'journey_day_completed';
  // "Save your place?": one reminder later today to finish Day 1 (the same
  // reminder as Home's "No time now?" link), and daily reminders from then on.
  const savePlace = moment === 'day_one_left' && journeyId != null;
  const when = readLaterTarget(new Date()).when;
  // After a seal the ask is about tomorrow's reading, with the time built in.
  const tomorrow = afterSeal && !!nextHook;
  const [rhythm, setRhythm] = useNotificationRhythm();
  const [picked, setPicked] = useState<NotificationRhythm | null>(null);
  const time = TIMES.find(t => t.rhythm === (picked ?? rhythm)) ?? TIMES[0];
  const scheme = useColorScheme() ?? 'light';
  const c = PAL[scheme];
  const styles = STYLES[scheme];
  const [, setPreference] = useNotificationPreference();

  function close(enable: boolean) {
    Haptics.selectionAsync();
    onClose();
    if (moment) {
      track('notification_prime_answered', {
        moment,
        choice: enable ? 'yes' : 'not_now',
        ...(reask ? { reask: true } : {}),
        ...(tomorrow && enable ? { rhythm: time.rhythm } : {}),
      });
    }
    if (!enable) {
      void markPrimePromptDeclined();
      return;
    }
    const owner = captureLocalDataOwner();
    requestNotificationPermission().then(async granted => {
      track('notification_optin', { granted, source: savePlace ? 'save_place' : 'pre_prime' });
      if (!granted || !owner()) return;
      if (tomorrow) setRhythm(time.rhythm);
      setPreference('daily');
      if (savePlace && journeyId) {
        const target = readLaterTarget(new Date());
        track('read_later_set', { when: target.when, granted, source: 'save_place' });
        await writeReadLater({ journeyId, dayIndex: 0, at: target.at.getTime() });
        void rescheduleNotifications();
      }
    }).catch(() => {});
  }

  if (!visible) return null;

  return (
    <Modal visible onShow={onShow} transparent animationType="fade" onRequestClose={() => close(false)}>
      <Pressable style={styles.backdrop} onPress={() => close(false)}>
        {/* Stop propagation so taps on the card don't dismiss it. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.glow}>
            <Ionicons name={savePlace ? 'bookmark-outline' : 'sunny-outline'} size={28} color={c.glowIcon} />
          </View>

          {tomorrow ? <Text style={styles.eyebrow}>TOMORROW</Text> : null}
          {tomorrow ? (
            <WrapText text={nextHook!} style={[styles.title, styles.hookTitle]} />
          ) : (
            <Text style={styles.title}>{savePlace ? 'Save your place?' : afterSeal ? 'Keep your streak going' : 'A verse each morning'}</Text>
          )}
          <WrapText
            text={tomorrow
              ? 'Want a nudge when it’s ready? One reminder a day, at the time you choose.'
              : savePlace
              ? `We’ll remind you ${when === 'tonight' ? 'tonight' : 'tomorrow morning'} to pick up Day 1 right where you left off. It only takes a minute or two.`
              : afterSeal
              ? 'Your next chapter each morning, and one gentle nudge in the evening if you haven’t read yet.'
              : 'A curated verse to sit with — sometimes one you’ve saved yourself — and a gentle nudge to stay with your reading plan.'}
            style={styles.body}
          />

          {tomorrow ? (
            <View style={styles.times}>
              {TIMES.map(t => {
                const on = t.rhythm === time.rhythm;
                return (
                  <Pressable
                    key={t.rhythm}
                    onPress={() => { Haptics.selectionAsync(); setPicked(t.rhythm); }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[styles.time, on && styles.timeOn]}
                  >
                    <Text style={[styles.timeLabel, on && styles.timeLabelOn]}>{t.label}</Text>
                    <Text style={[styles.timeAt, on && styles.timeLabelOn]}>{t.at}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.9 : 1 }]}
            onPress={() => close(true)}
          >
            <Text style={styles.primaryLabel}>{tomorrow ? `Remind me at ${time.at}` : savePlace ? `Yes, remind me ${when}` : afterSeal ? 'Yes, remind me' : 'Yes, each morning'}</Text>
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
  eyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11.5,
    letterSpacing: 1.8,
    color: c.primary === '#EFE4D2' ? c.glowIcon : c.primary,
    marginBottom: 8,
  },
  hookTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  times: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: -8, marginBottom: 18 },
  time: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.glow,
  },
  timeOn: { borderColor: c.glowIcon, backgroundColor: c.glow },
  timeLabel: { fontFamily: 'Newsreader_500Medium', fontSize: 15, color: c.ink2 },
  timeAt: { fontFamily: 'Newsreader_400Regular', fontSize: 13, color: c.muted, marginTop: 1 },
  timeLabelOn: { color: c.ink },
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
