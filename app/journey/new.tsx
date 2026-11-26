import { useCallback } from 'react';
import { setPersonProperties, track } from '@/lib/analytics';
import { editionProp } from '@/lib/journey/types';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import WrapText from '@/components/WrapText';
import { TOPICAL_STARTERS, isBookJourney, type StarterJourney } from '@/constants/StarterJourneys';
import { READING_PATH, READING_PATH_DAYS, READING_PATH_PLAN } from '@/constants/bookJourneys/path';
import { useJourney } from '@/lib/useJourney';
import { useAuth } from '@/lib/AuthContext';
import { type Journey, dayEndsChapter } from '@/lib/journey/types';
import { NativeTabBar } from '@/modules/liquid-glass';

// ─────────────────────────────────────────────────────────────────────────────
// Choose your path — a fine-press catalogue of reading journeys, in the same warm
// paper and gilt as the reading screen. The flagship plan leads (the whole road,
// Mark → Acts → Philippians, as one card), then the short topical plans with
// the custom composer as their last row, then the journeys already finished.
// ─────────────────────────────────────────────────────────────────────────────
const PAL = {
  light: {
    bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'] as const,
    bgFlat: '#FBF5EC',
    ink: '#2A1B10',
    ink2: '#5A4632',
    ink3: '#8A7156',
    ink4: '#B6A088',
    gilt: '#A8662A',
    giltDim: '#9A6230',
    giltSoft: 'rgba(168, 102, 42, 0.42)',
    giltLine: 'rgba(168, 102, 42, 0.24)',
    hairline: 'rgba(74, 52, 32, 0.12)',
    card: '#FFFDF8',
    cardBorder: 'rgba(120, 80, 40, 0.16)',
    cardTopEdge: 'rgba(255, 255, 255, 0.7)',
    accent: '#B5622E',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.28)',
    ctaFill: 'rgba(181, 98, 46, 0.10)',
    ctaBorder: 'rgba(181, 98, 46, 0.30)',
    shadow: '#7A4E22',
  },
  // By lamplight — same inks and gilt as the journey-day dark palette.
  dark: {
    bg: ['#171513', '#141210', '#111010'] as const,
    bgFlat: '#131211',
    ink: '#F7F2E8',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    gilt: '#E8BF82',
    giltDim: '#C9A167',
    giltSoft: 'rgba(224, 178, 110, 0.42)',
    giltLine: 'rgba(224, 184, 119, 0.26)',
    hairline: 'rgba(255, 255, 255, 0.17)',
    card: '#252321',
    cardBorder: 'rgba(224, 184, 119, 0.15)',
    cardTopEdge: 'rgba(255, 255, 255, 0.07)',
    accent: '#E0A672',
    accentTint: 'rgba(255, 255, 255, 0.05)',
    accentBorder: 'rgba(216, 155, 102, 0.36)',
    ctaFill: 'rgba(255, 255, 255, 0.05)',
    ctaBorder: 'rgba(216, 155, 102, 0.36)',
    shadow: '#000000',
  },
};

function usePal() {
  const scheme = useColorScheme() ?? 'light';
  return PAL[scheme];
}

export default function NewJourneyScreen() {
  const C = usePal();
  const scheme = useColorScheme() ?? 'light';
  const insets = useSafeInsets();
  const router = useRouter();
  const { active, history, paused, commit, startStarter, resume } = useJourney();
  const { isGuest } = useAuth();

  // A dedicated, immersive flow — hide the tab bar while choosing a path.
  // Re-hides on every focus (not just mount) so returning from a pushed screen
  // (e.g. /journey/custom) keeps the bar hidden; tab screens restore it on exit.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'ios') NativeTabBar.setVisible(false, true);
    }, []),
  );

  // Switching never costs progress: the journey being replaced is paused and
  // comes back with everything read when the reader picks it again, so no
  // replace warning is needed.

  // How far the reader is in a starter they've begun (reading now or paused).
  function progressFor(starter: StarterJourney): string | null {
    if (active?.starterKey === starter.key) return 'READING NOW';
    const set = paused.find(j => j.starterKey === starter.key);
    if (!set) return null;
    if (starter.format === 'book') {
      // Chapters, not days: Mark 1 is four short days on newer plans.
      const chapters = new Set(set.days.map(d => d.chapter)).size;
      const read = set.days.filter((d, i) => d.completed && dayEndsChapter(set, i)).length;
      return `CHAPTER ${Math.min(read + 1, chapters)} OF ${chapters}`;
    }
    const done = set.days.filter(d => d.completed).length;
    return `DAY ${Math.min(done + 1, set.days.length)} OF ${set.days.length}`;
  }
  // The flagship card is the whole road. Where it picks up: the book being
  // read now, else the book set aside for a short plan, else the first book
  // not yet finished (Mark for a new reader).
  const roadBooks = READING_PATH.map(sec => sec.starterKey).filter((k): k is string => k != null);
  const roadChapters = READING_PATH.reduce((n, sec) => n + sec.lastChapter - sec.firstChapter + 1, 0);
  const roadKey = (isBookJourney(active) ? active?.starterKey : undefined)
    ?? paused.find(j => isBookJourney(j))?.starterKey
    ?? roadBooks.find(k => !history.some(j => j.starterKey === k))
    ?? roadBooks[0];
  const roadRead = roadBooks.reduce((n, key) => {
    const copy = [active, ...paused, ...history].find(j => j?.starterKey === key);
    // Chapters, not days: Mark 1 is four short days on newer plans.
    return n + (copy ? copy.days.filter((d, i) => d.completed && dayEndsChapter(copy, i)).length : 0);
  }, 0);
  const roadProgress = isBookJourney(active)
    ? 'READING NOW'
    : roadRead >= roadChapters
      ? 'COMPLETED'
      : roadRead > 0
        ? `CHAPTER ${roadRead + 1} OF ${roadChapters}`
        : null;

  // Paused plans you wrote yourself have no row of their own above.
  const pausedCustom = paused.filter(j => !j.starterKey);

  // A picked plan opens on its road (Home), not straight into a day: pop the
  // whole journey flow (an open day behind "Start a different journey," this
  // chooser, the custom composer) back to the tabs and land on Home, where the
  // new plan's road is already drawn with today's card on it.
  function openRoad() {
    router.dismissAll();
    router.navigate('/(tabs)');
  }

  function onPickStarter(key: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void (async () => {
      try {
        const { journey, resumed } = await startStarter(key);
        if (!resumed) {
          track('journey_started', { starter_key: key, day_count: journey.days.length, ...editionProp(journey) });
          setPersonProperties({ journey_key: key, journey_days_done: 0 });
        }
        openRoad();
      } catch {
        Alert.alert('Could not start that journey', 'Please try again.');
      }
    })();
  }

  // Pick a paused plan back up where the reader left it.
  function onResume(journey: Journey) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!resume(journey.id)) return;
    openRoad();
  }

  // Re-read a finished journey: a fresh, uncompleted copy becomes active.
  function onReadAgain(finished: Journey) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const now = Date.now();
    const fresh: Journey = {
      ...finished,
      id: `journey-${now}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      completedAt: undefined,
      // Keep the authored text (and any generated explanation); drop every
      // trace of the last run so ticks, answers and prayers start fresh.
      days: finished.days.map(d => ({
        ...d,
        completed: false,
        completedAt: undefined,
        readDone: undefined,
        reflection: undefined,
        prayer: undefined,
      })),
    };
    commit(fresh);
    openRoad();
  }

  // Open the custom composer. Guests go through too — the free-taste quota
  // lives server-side and raises the account upsell when it runs out, and a
  // session (guest or signed-in) always exists past the routing gate.
  function onCustom() {
    Haptics.selectionAsync();
    track('custom_journey_tapped', { signed_in: !isGuest });
    router.push('/journey/custom');
  }

  return (
    <View style={[styles.root, { backgroundColor: C.bgFlat }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <LinearGradient colors={C.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />

      {/* Back chevron — bare gilt, matching the reading screen's chrome */}
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={14}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Ionicons name="chevron-back" size={25} color={C.gilt} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 48 }]}
      >
        {/* Masthead */}
        <WrapText text={'What do you want\nto walk through?'} style={[styles.heading, { color: C.ink }]} />

        {/* The flagship: the whole road as one plan. */}
        <SectionLabel label="MAIN PLAN" first />
        <HeroStarterCard
          icon="book-outline"
          title={READING_PATH_PLAN.cardTitle}
          subtitle={READING_PATH_PLAN.subtitle}
          meta={roadProgress ?? `${READING_PATH_DAYS} DAYS · ${roadBooks.length} BOOKS`}
          cta={roadProgress && roadProgress !== 'COMPLETED' ? 'Continue' : 'Begin'}
          onPress={() => onPickStarter(roadKey)}
        />

        {/* The short topical plans, with "shape your own" as the final row */}
        <SectionLabel label="SHORT PLANS" />
        <View style={[styles.groupCard, { backgroundColor: C.card, borderColor: C.cardBorder, shadowColor: C.shadow }]}>
          <View style={[styles.cardTopEdge, { backgroundColor: C.cardTopEdge }]} pointerEvents="none" />
          {TOPICAL_STARTERS.map((s, i) => (
            <StarterRow key={s.key} starter={s} progress={progressFor(s)} first={i === 0} onPress={() => onPickStarter(s.key)} />
          ))}
          <CustomPathRow onPress={onCustom} />
        </View>

        {/* Plans of your own you set aside, to pick back up */}
        {pausedCustom.length > 0 && (
          <>
            <SectionLabel label="YOUR PLANS" />
            <View style={[styles.groupCard, { backgroundColor: C.card, borderColor: C.cardBorder, shadowColor: C.shadow }]}>
              <View style={[styles.cardTopEdge, { backgroundColor: C.cardTopEdge }]} pointerEvents="none" />
              {pausedCustom.map((j, i) => (
                <PausedRow key={j.id} journey={j} first={i === 0} onPress={() => onResume(j)} />
              ))}
            </View>
          </>
        )}

        {/* Completed */}
        {history.length > 0 && (
          <>
            <SectionLabel label="COMPLETED" />
            <View style={[styles.groupCard, { backgroundColor: C.card, borderColor: C.cardBorder, shadowColor: C.shadow }]}>
              <View style={[styles.cardTopEdge, { backgroundColor: C.cardTopEdge }]} pointerEvents="none" />
              {history.map((j, i) => (
                <FinishedRow key={j.id} journey={j} first={i === 0} onPress={() => onReadAgain(j)} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

// The featured path — the screen's focal card: gilt mark, large serif title,
// the full arc in a sentence, day count, and the one terracotta action.
function HeroStarterCard({ icon, title, subtitle, meta, cta, onPress }: {
  icon: string;
  title: string;
  subtitle: string;
  meta: string;
  cta: string;
  onPress: () => void;
}) {
  const C = usePal();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.hero,
        { backgroundColor: C.card, borderColor: C.cardBorder, shadowColor: C.shadow, opacity: pressed ? 0.94 : 1 },
      ]}
    >
      <View style={[styles.cardTopEdge, { backgroundColor: C.cardTopEdge }]} pointerEvents="none" />
      <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={24} color={C.gilt} />
      <WrapText text={title} style={[styles.heroTitle, { color: C.ink }]} />
      <WrapText text={subtitle} style={[styles.heroSubtitle, { color: C.ink3 }]} />
      <View style={styles.heroFooter}>
        <Text style={[styles.heroMeta, { color: C.gilt }]}>{meta}</Text>
        <View style={[styles.heroCta, { backgroundColor: C.ctaFill, borderColor: C.ctaBorder }]}>
          <Text style={[styles.heroCtaText, { color: C.accent }]}>{cta}</Text>
          <Ionicons name="arrow-forward" size={14} color={C.accent} />
        </View>
      </View>
    </Pressable>
  );
}

// A secondary path — a compact two-line row inside the grouped "more paths"
// card: title, a short description, and the day count.
function StarterRow({ starter, progress, first, onPress }: { starter: StarterJourney; progress: string | null; first: boolean; onPress: () => void }) {
  const C = usePal();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopColor: C.hairline, borderTopWidth: StyleSheet.hairlineWidth },
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <Ionicons name={starter.icon as keyof typeof Ionicons.glyphMap} size={19} color={C.gilt} />
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: C.ink }]} numberOfLines={1}>{starter.title}</Text>
        <Text style={[styles.rowBlurb, { color: C.ink3 }]} numberOfLines={1}>{starter.blurb}</Text>
      </View>
      <Text style={[styles.rowMeta, { color: C.gilt }]}>{progress ?? dayCountLabel(starter)}</Text>
    </Pressable>
  );
}

// The custom path — the closing row of "more paths." Same shape as a starter
// row, but an accent pencil and a forward arrow mark it as one you write yourself.
function CustomPathRow({ onPress }: { onPress: () => void }) {
  const C = usePal();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderTopColor: C.hairline, borderTopWidth: StyleSheet.hairlineWidth },
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <Ionicons name="pencil-outline" size={19} color={C.accent} />
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: C.ink }]} numberOfLines={1}>Shape your own</Text>
        <Text style={[styles.rowBlurb, { color: C.ink3 }]} numberOfLines={1}>A path in your own words.</Text>
      </View>
      <Ionicons name="arrow-forward" size={17} color={C.accent} />
    </Pressable>
  );
}

// A finished journey — a quiet archive row with a gilt seal and a re-read action.
function FinishedRow({ journey, first, onPress }: { journey: Journey; first: boolean; onPress: () => void }) {
  const C = usePal();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopColor: C.hairline, borderTopWidth: StyleSheet.hairlineWidth },
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <Ionicons name="checkmark-circle" size={20} color={C.gilt} />
      <View style={styles.flex}>
        <Text style={[styles.finishedTitle, { color: C.ink2 }]} numberOfLines={1}>{journey.title}</Text>
        <Text style={[styles.finishedMeta, { color: C.ink4 }]}>{journey.days.length} DAYS · COMPLETED</Text>
      </View>
      <Text style={[styles.readAgain, { color: C.gilt }]}>Read again</Text>
    </Pressable>
  );
}

// A plan of the reader's own, set aside: how far they got, and Continue.
function PausedRow({ journey, first, onPress }: { journey: Journey; first: boolean; onPress: () => void }) {
  const C = usePal();
  const done = journey.days.filter(d => d.completed).length;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopColor: C.hairline, borderTopWidth: StyleSheet.hairlineWidth },
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <Ionicons name="bookmark-outline" size={19} color={C.gilt} />
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: C.ink }]} numberOfLines={1}>{journey.title}</Text>
        <Text style={[styles.finishedMeta, { color: C.ink4 }]}>{`DAY ${Math.min(done + 1, journey.days.length)} OF ${journey.days.length}`}</Text>
      </View>
      <Text style={[styles.readAgain, { color: C.gilt }]}>Continue</Text>
    </Pressable>
  );
}

// A book reads one chapter a day, so its length is its chapters.
function dayCountLabel(starter: StarterJourney): string {
  return starter.format === 'book' ? `${starter.days.length} CHAPTERS` : `${starter.days.length} DAYS`;
}

function SectionLabel({ label, first = false }: { label: string; first?: boolean }) {
  const C = usePal();
  return (
    <View style={[styles.sectionLabelRow, first && styles.sectionLabelFirst]}>
      <View style={[styles.tick, { backgroundColor: C.gilt }]} />
      <Text style={[styles.sectionLabel, { color: C.gilt }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },

  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingBottom: 2 },
  backBtn: { width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' },

  content: { paddingHorizontal: 24, paddingTop: 10 },

  // Masthead
  heading: {
    fontFamily: 'Newsreader_300Light', fontSize: 34, lineHeight: 41, letterSpacing: -0.5,
    textAlign: 'center', marginTop: 8, marginBottom: 28, includeFontPadding: false,
  },

  // Section label (left-aligned eyebrow)
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 32, marginBottom: 14 },
  sectionLabelFirst: { marginTop: 0 },
  tick: { width: 16, height: 1.5, borderRadius: 1 },
  sectionLabel: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },

  // A whisper of light along the top edge of every card
  cardTopEdge: { position: 'absolute', top: 0, left: 18, right: 18, height: 1, borderTopLeftRadius: 18, borderTopRightRadius: 18 },

  // Featured path (hero)
  hero: {
    borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 20,
    shadowOpacity: 0.14, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  heroTitle: { fontFamily: 'Newsreader_400Regular', fontSize: 29, lineHeight: 35, letterSpacing: -0.4, marginTop: 16, includeFontPadding: false },
  heroSubtitle: { fontFamily: 'Newsreader_400Regular', fontSize: 15.5, lineHeight: 22, marginTop: 9 },
  heroFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20 },
  heroMeta: { fontFamily: 'Newsreader_500Medium', fontSize: 10, letterSpacing: 1.8 },
  heroCta: {
    flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingHorizontal: 20, borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroCtaText: { fontFamily: 'Newsreader_500Medium', fontSize: 15, letterSpacing: 0.1, includeFontPadding: false },

  // Grouped card (more paths + completed) and its rows
  groupCard: {
    borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18,
    shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2,
  },
  groupAfterHero: { marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  rowTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 17, lineHeight: 22, includeFontPadding: false },
  rowBlurb: { fontFamily: 'Newsreader_400Regular', fontSize: 13, lineHeight: 17, marginTop: 2 },
  rowMeta: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 1.6 },

  // Completed (archive) row text
  finishedTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 16.5, lineHeight: 21, includeFontPadding: false },
  finishedMeta: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 1.4, marginTop: 4 },
  readAgain: { fontFamily: 'Newsreader_500Medium', fontSize: 13.5 },
});
