import {
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  completedCount,
  currentDayIndex,
  daySealedToday,
  dayReference,
  type Journey,
} from '@/lib/journey/types';
import { type NextJourneySuggestion } from '@/constants/StarterJourneys';
import WrapText from '@/components/WrapText';
import { track } from '@/lib/analytics';

// ─────────────────────────────────────────────────────────────────────────────
// The journey is the home's hero, composed as the title page of a fine edition —
// the light-theme version: a warm ivory page, an inset gilt frame (the bookplate),
// a centered setting with generous rhythm, a printer's ornament, the day's reading
// as the hero, and the brand's terracotta as the one action. Gilt on ivory.
// ─────────────────────────────────────────────────────────────────────────────
const PAL = {
  light: {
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
  // the hero's one primary action — a SOLID terracotta press with cream type.
  // This is the home's single solid-accent CTA; every secondary card keeps the
  // soft tint, so the eye knows immediately which card to act on.
  ctaFill: '#BC7148',
  ctaFillPressed: '#A86138',
  onAccent: '#FCF6EC',
  accent: '#B5622E',
  shadow: '#7A4E22',
},
  // The dark home's lamp: the same warm elevated plate as Home's dark palette —
  // the card is the light source on the espresso page, gilt tooling brightened
  // to read against it.
  dark: {
    vessel: ['#2A2825', '#242220', '#1F1D1B'] as [string, string, string],
    topSheen: ['rgba(255, 255, 255, 0.06)', 'rgba(255, 255, 255, 0)'] as [string, string],
    frame: 'rgba(224, 186, 128, 0.52)',
    edge: 'rgba(0, 0, 0, 0.55)',
    edgeLight: 'rgba(255, 255, 255, 0.10)',
    gilt: '#DFB077',
    giltSoft: 'rgba(224, 186, 128, 0.48)',
    ink: '#F8F4EC',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    ctaFill: '#EFE4D2',
    ctaFillPressed: '#E0D2B9',
    onAccent: '#2A1B10',
    accent: '#E0A672',
    shadow: '#000000',
  },
} as const;

function usePal() {
  const scheme = useColorScheme() ?? 'light';
  return PAL[scheme];
}

type Props = {
  active: Journey | null;
  hasHistory: boolean;
  loading?: boolean;
  /** The one plan Home recommends once a journey has been finished (and none is
   *  active). Rendered as the card's continuation state: the plan itself with a
   *  solid Begin CTA, plus a quiet "choose different" line beneath it. */
  suggestion?: NextJourneySuggestion | null;
  onContinue: (dayIndex: number) => void;
  onOpenCreate: () => void;
  onBeginSuggested?: (suggestion: NextJourneySuggestion) => void;
  /** Book journeys sit on the reading path; this opens the whole road. */
  onOpenPath?: () => void;
};

export default function JourneyCard({
  active,
  hasHistory,
  loading,
  suggestion,
  onContinue,
  onOpenCreate,
  onBeginSuggested,
  onOpenPath,
}: Props) {
  const C = usePal();
  const showInvite = !active;
  const showNext = !active && !!suggestion && !!onBeginSuggested;

  // With an active plan, the eyebrow carries the plan's own name; without one it
  // keeps the "your journey" framing for the invite states.
  const sealed = active ? daySealedToday(active) : null;
  const eyebrow = active
    ? sealed
      ? `DAY ${sealed.index + 1} OF ${active.days.length} COMPLETE`
      : (active.title?.trim() ? active.title.trim().toUpperCase() : 'YOUR JOURNEY')
    : hasHistory
      ? 'CONTINUE YOUR PATH'
      : 'START HERE';

  function openCreate() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onOpenCreate();
  }

  return (
    <View style={styles.zone}>
      <Vessel>
        <Text style={[styles.eyebrow, { color: C.gilt }]} numberOfLines={1}>{eyebrow}</Text>

        {loading && showInvite ? (
          <BusyBody label="Your journey" />
        ) : active ? (
          sealed ? (
            <RestBody journey={active} onReadAhead={onContinue} onOpenPath={onOpenPath} />
          ) : (
            <ActiveBody journey={active} onContinue={onContinue} onOpenPath={onOpenPath} />
          )
        ) : showNext ? (
          <NextBody
            suggestion={suggestion}
            onBegin={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onBeginSuggested(suggestion);
            }}
            onChooseDifferent={() => {
              Haptics.selectionAsync();
              onOpenCreate();
            }}
          />
        ) : (
          <InviteBody
            title={hasHistory ? 'Ready for what’s next' : 'Your daily reading'}
            body={
              hasHistory
                ? 'Pick a path or shape your own — a little each day.'
                : 'A short, guided Bible reading each day, with space to reflect — shaped around whatever you’re walking through.'
            }
            cta={hasHistory ? 'Begin the next journey' : 'Choose your reading'}
            onPress={openCreate}
          />
        )}
      </Vessel>
    </View>
  );
}

// The page: a warm ivory gradient, a whisper of light along the top, a hairline
// warm edge, and an inset gilt frame — the bookplate.
function Vessel({ children }: { children: React.ReactNode }) {
  const C = usePal();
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
  const C = usePal();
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
  onOpenPath,
}: {
  journey: Journey;
  onContinue: (dayIndex: number) => void;
  onOpenPath?: () => void;
}) {
  const C = usePal();
  const total = journey.days.length;
  const done = completedCount(journey);
  const idx = currentDayIndex(journey);
  const day = journey.days[idx];
  const dayLabel = done === 0 ? 'Continue your reading' : 'Continue reading';
  // The plan name now lives in the card's eyebrow, so the meta is just position.
  const meta = `DAY ${idx + 1} OF ${total}`;

  return (
    <>
      <WrapText text={day.theme} style={[styles.theme, { color: C.ink }]} maxLines={3} />

      {/* Day position and the day's reference, side by side under the title. */}
      <Text style={styles.metaLine} numberOfLines={1}>
        <Text style={{ color: C.ink4 }}>{meta}</Text>
        <Text style={{ color: C.giltSoft }}>{'   ·   '}</Text>
        <Text style={{ color: C.gilt }}>{dayReference(day).toUpperCase()}</Text>
      </Text>

      <CtaButton
        label={dayLabel}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onContinue(idx); }}
      />
      {onOpenPath ? <PathLink onPress={onOpenPath} /> : null}
    </>
  );
}

// The quiet way onto the whole road, under a book journey's action.
function PathLink({ onPress, tight }: { onPress: () => void; tight?: boolean }) {
  const C = usePal();
  return (
    <Pressable
      onPress={() => { Haptics.selectionAsync(); onPress(); }}
      hitSlop={10}
      style={({ pressed }) => [styles.altLink, tight && styles.altLinkTight, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={[styles.altLinkText, { color: C.gilt }]}>See your whole path</Text>
    </Pressable>
  );
}

// The rest state — today's reading is done, so the solid CTA withdraws (its
// absence is the "you're done" signal). "Until tomorrow" stays the hero, and
// tomorrow's hook sits under it as a bare subtitle (no "Tomorrow:" prefix —
// that Aug 26 version was dropped; hook-as-hero was tried Aug 29 and found too
// big): a sign-off alone gave the reader nothing to come back for. Older plans
// without hooks show the sign-off only. One gilt line stays for eager readers.
function RestBody({
  journey,
  onReadAhead,
  onOpenPath,
}: {
  journey: Journey;
  onReadAhead: (dayIndex: number) => void;
  onOpenPath?: () => void;
}) {
  const C = usePal();
  const total = journey.days.length;
  const done = daySealedToday(journey);
  const nextIdx = currentDayIndex(journey);
  const next = journey.days[nextIdx];
  if (!done || !next) return null;

  const hook = next.hook?.trim();

  return (
    <>
      <WrapText text="Until tomorrow" style={[styles.theme, { color: C.ink }]} maxLines={2} />

      {/* Tomorrow's hook, set as the card's subtitle in the same body voice
          as the invite copy (Newsreader Regular — italic and tracked-caps
          versions were both hard to read), straight under the sign-off. */}
      {hook ? (
        <WrapText text={hook} style={[styles.invite, styles.tease, { color: C.ink2 }]} maxLines={3} />
      ) : null}

      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          track('journey_read_ahead', { day_index: nextIdx, day_count: total });
          onReadAhead(nextIdx);
        }}
        hitSlop={10}
        style={({ pressed }) => [styles.restLink, hook && styles.restLinkTight, { opacity: pressed ? 0.5 : 1 }]}
      >
        {/* The arrow is its own untracked span — the eyebrow's letterSpacing
            would otherwise add trailing space after it and shift the line. */}
        <Text style={[styles.eyebrow, { color: C.accent }]}>
          READ AHEAD
          <Text style={styles.eyebrowArrow}>{' →'}</Text>
        </Text>
      </Pressable>
      {onOpenPath ? <PathLink onPress={onOpenPath} tight /> : null}
    </>
  );
}

// The continuation state — a finished reader with no active plan. The suggested
// next journey is set like a title page of its own: its name as the hero, its
// one-line arc beneath, the solid Begin CTA, and a quiet alternative under it.
function NextBody({
  suggestion,
  onBegin,
  onChooseDifferent,
}: {
  suggestion: NextJourneySuggestion;
  onBegin: () => void;
  onChooseDifferent: () => void;
}) {
  const C = usePal();
  const title = suggestion.kind === 'starter' ? suggestion.starter.title : 'Shape your own';
  const body =
    suggestion.kind === 'starter'
      ? suggestion.starter.subtitle
      : 'A path in your own words, built around what is on your heart.';
  return (
    <>
      <WrapText text={title} style={[styles.theme, { color: C.ink }]} maxLines={3} />
      <WrapText text={body} style={[styles.invite, { color: C.ink2 }]} />
      <Ornament />
      <CtaButton label="Begin this journey" onPress={onBegin} />
      <Pressable onPress={onChooseDifferent} hitSlop={10} style={({ pressed }) => [styles.altLink, { opacity: pressed ? 0.5 : 1 }]}>
        <Text style={[styles.altLinkText, { color: C.gilt }]}>or choose a different journey</Text>
      </Pressable>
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
  const C = usePal();
  return (
    <>
      <WrapText text={title} style={[styles.theme, { color: C.ink }]} />
      <WrapText text={body} style={[styles.invite, { color: C.ink2 }]} />
      <Ornament />
      <CtaButton label={cta} onPress={onPress} />
    </>
  );
}

function BusyBody({ label }: { label: string }) {
  const C = usePal();
  return (
    <View style={styles.busy}>
      <WrapText text={label} style={[styles.busyText, { color: C.ink2 }]} />
      <Ornament />
    </View>
  );
}

// The one action — the home's single SOLID terracotta CTA, cream type, lifted on
// its own shadow. Every secondary card uses the soft tint; this is the hero's.
function CtaButton({ label, onPress }: { label: string; onPress: () => void }) {
  const C = usePal();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cta,
        { backgroundColor: pressed ? C.ctaFillPressed : C.ctaFill, shadowColor: C.accent },
      ]}
    >
      <Text style={[styles.ctaText, { color: C.onAccent }]}>{label}</Text>
      <Text style={[styles.ctaArrow, { color: C.onAccent }]}>→</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  zone: {
    marginTop: 12,
    marginHorizontal: 24,
  },
  lift: {
    borderRadius: 22,
    shadowOpacity: 0.24,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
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
    // Roomy top with a normal bottom — the height lives above the CTA (see the
    // cta marginTop), so the card stays tall without the button floating.
    paddingTop: 54,
    paddingBottom: 30,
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
  eyebrowArrow: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 12,
    letterSpacing: 0,
  },

  // Hero — the day's theme, set large and light like a fine title page.
  theme: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 39,
    lineHeight: 47,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginTop: 14,
    includeFontPadding: false,
  },
  // The rest state's one action — a quiet gilt line where the solid CTA would
  // sit, with enough air above it that the card keeps its title-page calm.
  // Extra bottom padding matches the card's roomy top so the sealed card sits
  // evenly (measured Aug 29: gaps read 21/36/44 with a 52-top/38-bottom).
  restLink: {
    marginTop: 46,
    paddingTop: 6,
    paddingBottom: 20,
    alignItems: 'center',
  },
  // With the tease in place the card already has its height; the link tucks in.
  restLinkTight: {
    marginTop: 16,
  },
  // Tomorrow's hook — the invite voice, wrapping to a few centered lines.
  tease: {
    maxWidth: 280,
    marginTop: 10,
  },
  // Day position + reference on one centered line; color is set per span.
  metaLine: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11.5,
    letterSpacing: 1.5,
    textAlign: 'center',
    marginTop: 14,
  },

  // Printer's ornament
  ornament: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 16,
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

  // CTA — the home's soft terracotta-tint button.
  cta: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 25,
    marginTop: 40,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.20,
    shadowRadius: 11,
    elevation: 3,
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
  // The quiet way out of the suggested plan — a gilt text line under the CTA.
  altLink: { marginTop: 18, alignItems: 'center' },
  // Under the rest state's READ AHEAD, whose own bottom padding already spaces it.
  altLinkTight: { marginTop: -4 },
  altLinkText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 14.5,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
});
