import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  completedCount,
  currentDayIndex,
  dayReference,
  type Journey,
} from '@/lib/journey/types';

// ─────────────────────────────────────────────────────────────────────────────
// The journey is the home's hero, composed as the title page of a fine edition —
// the light-theme version: a warm ivory page, an inset gilt frame (the bookplate),
// a centered setting with generous rhythm, a printer's ornament, the day's reading
// as the hero, and the brand's terracotta as the one action. Gilt on ivory.
// ─────────────────────────────────────────────────────────────────────────────
const C = {
  // warm ivory page kept light and even, top to bottom, so the lower edge stays
  // crisp against the parchment instead of fading into it
  vessel: ['#FFFDF8', '#FCF6EC', '#FAF3E5'] as [string, string, string],
  topSheen: ['rgba(255, 255, 255, 0.6)', 'rgba(255, 255, 255, 0)'] as [string, string],
  frame: 'rgba(168, 133, 74, 0.50)',
  edge: 'rgba(120, 80, 40, 0.17)',
  edgeLight: 'rgba(255, 255, 255, 0.7)',
  gilt: '#A37E40',
  giltSoft: 'rgba(168, 133, 74, 0.45)',
  ink: '#33241A',
  ink2: '#5A4B3B',
  ink3: '#83715F',
  ink4: '#A0876A',
  // the home's button language: a soft terracotta-tint fill, a terracotta
  // hairline, terracotta text — matching the "Reflect on this" / prayer actions
  ctaFill: 'rgba(181, 98, 46, 0.10)',
  ctaBorder: 'rgba(181, 98, 46, 0.30)',
  accent: '#B5622E',
  shadow: '#7A4E22',
  accentError: '#B5622E',
} as const;

type Props = {
  active: Journey | null;
  hasHistory: boolean;
  isGuest: boolean;
  loading?: boolean;
  onContinue: (dayIndex: number) => void;
  onGenerate: () => Promise<unknown>;
  onSignIn: () => void;
};

export default function JourneyCard({
  active,
  hasHistory,
  isGuest,
  loading,
  onContinue,
  onGenerate,
  onSignIn,
}: Props) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = generating || (!!loading && !active);

  async function runGenerate() {
    if (generating) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setError(null);
    setGenerating(true);
    try {
      await onGenerate();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not shape your journey. Please try again.');
    } finally {
      setGenerating(false);
    }
  }

  const eyebrow = active
    ? 'YOUR JOURNEY'
    : isGuest
      ? 'YOUR JOURNEY AWAITS'
      : hasHistory
        ? 'WHAT’S NEXT'
        : 'BEGIN YOUR JOURNEY';

  return (
    <View style={styles.zone}>
      <Vessel>
        <Text style={[styles.eyebrow, { color: C.gilt }]} numberOfLines={1}>{eyebrow}</Text>

        {busy ? (
          <BusyBody label={generating ? 'Shaping your journey…' : 'Your journey'} />
        ) : active ? (
          <ActiveBody journey={active} onContinue={onContinue} />
        ) : isGuest ? (
          <InviteBody
            title="A path made for you"
            body="Sign in and Selah will shape a personal reading journey from what you shared."
            cta="Sign in to begin"
            onPress={() => { Haptics.selectionAsync(); onSignIn(); }}
          />
        ) : (
          <InviteBody
            title={hasHistory ? 'Ready for what’s next' : 'A path made for you'}
            body={
              hasHistory
                ? 'Selah will shape your next journey from where you’ve been.'
                : 'Selah will shape a personal reading journey from what you shared — a little each day.'
            }
            cta={hasHistory ? 'Begin the next journey' : 'Shape my journey'}
            onPress={runGenerate}
          />
        )}

        {error && <Text style={[styles.error, { color: C.accentError }]}>{error}</Text>}
      </Vessel>
    </View>
  );
}

// The page: a warm ivory gradient, a whisper of light along the top, a hairline
// warm edge, and an inset gilt frame — the bookplate.
function Vessel({ children }: { children: React.ReactNode }) {
  return (
    <View style={[styles.lift, { shadowColor: C.shadow }]}>
      <View style={styles.clip}>
        <LinearGradient colors={C.vessel} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={C.topSheen} locations={[0, 1]} style={styles.sheen} pointerEvents="none" />
        <View style={[styles.edgeLight, { backgroundColor: C.edgeLight }]} pointerEvents="none" />
        <View style={[styles.frame, { borderColor: C.frame }]} pointerEvents="none" />
        <View style={styles.body}>{children}</View>
      </View>
      <View style={[styles.cardBorder, { borderColor: C.edge }]} pointerEvents="none" />
    </View>
  );
}

// A printer's ornament: a small gilt lozenge flanked by fine rules.
function Ornament() {
  return (
    <View style={styles.ornament}>
      <View style={[styles.ornRule, { backgroundColor: C.giltSoft }]} />
      <View style={[styles.ornLozenge, { borderColor: C.gilt }]} />
      <View style={[styles.ornRule, { backgroundColor: C.giltSoft }]} />
    </View>
  );
}

function ActiveBody({
  journey,
  onContinue,
}: {
  journey: Journey;
  onContinue: (dayIndex: number) => void;
}) {
  const total = journey.days.length;
  const done = completedCount(journey);
  const idx = currentDayIndex(journey);
  const day = journey.days[idx];
  const dayLabel = done === 0 ? 'Begin today’s reading' : 'Continue reading';
  const arc = journey.title?.trim().toUpperCase();
  const meta = arc
    ? `DAY ${idx + 1} OF ${total}   ·   ${arc}`
    : `DAY ${idx + 1} OF ${total}`;

  return (
    <>
      <Text style={[styles.theme, { color: C.ink }]} numberOfLines={3}>
        {day.theme}
      </Text>
      <Text style={[styles.reference, { color: C.gilt }]}>{dayReference(day).toUpperCase()}</Text>

      <Ornament />

      <Text style={[styles.meta, { color: C.ink4 }]} numberOfLines={1}>{meta}</Text>

      <CtaButton
        label={dayLabel}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onContinue(idx); }}
      />
    </>
  );
}

function InviteBody({
  title,
  body,
  cta,
  onPress,
}: {
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <>
      <Text style={[styles.theme, { color: C.ink }]}>{title}</Text>
      <Text style={[styles.invite, { color: C.ink2 }]}>{body}</Text>
      <Ornament />
      <CtaButton label={cta} onPress={onPress} />
    </>
  );
}

function BusyBody({ label }: { label: string }) {
  return (
    <View style={styles.busy}>
      <Text style={[styles.busyText, { color: C.ink2 }]}>{label}</Text>
      <Ornament />
    </View>
  );
}

// The one action — the same soft terracotta-tint button the rest of the home uses.
function CtaButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cta,
        { backgroundColor: C.ctaFill, borderColor: C.ctaBorder, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[styles.ctaText, { color: C.accent }]}>{label}</Text>
      <Text style={[styles.ctaArrow, { color: C.accent }]}>→</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  zone: {
    marginTop: 26,
    marginHorizontal: 24,
  },
  lift: {
    borderRadius: 22,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 7,
  },
  clip: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
  },
  edgeLight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },
  frame: {
    position: 'absolute',
    top: 15,
    left: 15,
    right: 15,
    bottom: 15,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: {
    paddingHorizontal: 34,
    paddingTop: 38,
    paddingBottom: 34,
    alignItems: 'center',
  },
  cardBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
  },
  eyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 3.4,
    textAlign: 'center',
  },

  // Hero — the day's theme, set large and light like a fine title page.
  theme: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 39,
    lineHeight: 47,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginTop: 20,
    includeFontPadding: false,
  },
  reference: {
    fontFamily: 'Newsreader_500Medium_Italic',
    fontSize: 12,
    letterSpacing: 1.4,
    textAlign: 'center',
    marginTop: 18,
  },

  // Printer's ornament
  ornament: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 24,
  },
  ornRule: {
    width: 30,
    height: StyleSheet.hairlineWidth,
  },
  ornLozenge: {
    width: 6,
    height: 6,
    borderWidth: 1,
    transform: [{ rotate: '45deg' }],
  },
  meta: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.2,
    textAlign: 'center',
    marginTop: 18,
  },

  // Invite + busy
  invite: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 26,
    textAlign: 'center',
    marginTop: 14,
    maxWidth: 300,
  },
  busy: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  busyText: {
    fontFamily: 'Newsreader_300Light_Italic',
    fontSize: 26,
    letterSpacing: -0.2,
    textAlign: 'center',
    marginTop: 16,
  },

  // CTA — the home's soft terracotta-tint button.
  cta: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 24,
  },
  ctaText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  ctaArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    includeFontPadding: false,
  },
  error: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 14,
  },
});
