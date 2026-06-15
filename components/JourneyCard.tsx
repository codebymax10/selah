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
// The journey is the home's hero, composed as the title page of a fine, gilt-
// edged edition: deep ink, an inset gilt frame (a bookplate), a centered setting
// with generous rhythm, a printer's ornament, and the day's reading as the hero.
// Premium here is composition and material restraint — no glow, no gradients — so
// the card reads as one deliberate, expensive object. The one action is a bone
// pill: the high-contrast move against the ink.
// ─────────────────────────────────────────────────────────────────────────────
const C = {
  // richer tonal range top→bottom so the surface reads as a lit material, not a
  // flat black rectangle
  vessel: ['#2F2419', '#1B130B', '#080604'] as [string, string, string],
  topSheen: ['rgba(255, 240, 214, 0.09)', 'rgba(255, 240, 214, 0)'] as [string, string],
  ground: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.42)'] as [string, string],
  // crisp, luminous gold — not the murky tone from before
  frame: 'rgba(226, 195, 124, 0.55)',
  edge: 'rgba(226, 195, 124, 0.26)',
  edgeLight: 'rgba(255, 244, 214, 0.20)',
  gilt: '#E2C37C',
  giltDim: '#B79A5E',
  giltSoft: 'rgba(226, 195, 124, 0.55)',
  ink: '#FAF4E9',
  ink2: '#CDBDA2',
  ink3: '#AC9A77',
  ink4: '#8A7958',
  bone: '#F4ECDD',
  bonePressed: '#E4D8C2',
  onBone: '#1A130C',
  shadow: '#000000',
  accentError: '#E0A268',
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

// The ink page: a deep gradient grounded by a soft vignette, a whisper of light
// across the top, a hairline gilt outer edge, and an inset gilt frame — the
// bookplate that turns the card into a title page.
function Vessel({ children }: { children: React.ReactNode }) {
  return (
    <View style={[styles.lift, { shadowColor: C.shadow }]}>
      <View style={styles.clip}>
        <LinearGradient colors={C.vessel} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={C.topSheen} locations={[0, 1]} style={styles.sheen} pointerEvents="none" />
        <LinearGradient colors={C.ground} locations={[0.5, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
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
      <Text style={[styles.reference, { color: C.ink3 }]}>{dayReference(day).toUpperCase()}</Text>

      <Ornament />

      <Text style={[styles.meta, { color: C.giltDim }]} numberOfLines={1}>{meta}</Text>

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

// The one solid action — a bone pill with near-black text.
function CtaButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cta,
        { backgroundColor: pressed ? C.bonePressed : C.bone, shadowColor: C.shadow },
      ]}
    >
      <Text style={[styles.ctaText, { color: C.onBone }]}>{label}</Text>
      <Text style={[styles.ctaArrow, { color: C.onBone }]}>→</Text>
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
    shadowOpacity: 0.42,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 20 },
    elevation: 12,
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
    height: '38%',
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

  meta: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 2.2,
    textAlign: 'center',
    marginTop: 18,
  },

  // CTA
  cta: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 52,
    borderRadius: 26,
    marginTop: 22,
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  ctaText: {
    fontFamily: 'Newsreader_600SemiBold',
    fontSize: 16,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  ctaArrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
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
