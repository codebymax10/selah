import { useKeyedAsyncResult } from '@/lib/useKeyedAsyncResult';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  CORE_FEELINGS,
  MORE_FEELINGS,
  type Feeling,
  type FeelingPassage,
} from '@/lib/feelingVerses';
import { prefetchChapters } from '@/lib/bibleApi';
import { generateQuickPrayer } from '@/lib/quickPrayer';
import { useTranslation } from '@/lib/useTranslation';
import { usePassageText } from '@/lib/usePassageText';
import WrapText from '@/components/WrapText';
import { quoteVerse } from '@/lib/quoteVerse';

// The subset of the Home palette this card paints with. The Home palette is a
// superset, so it can be passed straight through as `colors`.
export type FeelingCardColors = {
  card: string;
  cardBorder: string;
  shadow: string;
  ink: string;
  ink2: string;
  ink3: string;
  ink4: string;
  accent: string;
  accentTint: string;
  accentBorder: string;
  divider: string;
  rowFill: string;
  rowFillPressed: string;
};

// Home's palette for this card, for screens that don't carry Home's palette
// (the Ask tab shows the card too).
export const FEELING_CARD_COLORS: Record<'light' | 'dark', FeelingCardColors> = {
  light: {
    card: 'rgba(255, 251, 244, 0.62)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    shadow: '#3A2716',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentTint: 'rgba(181, 98, 46, 0.10)',
    accentBorder: 'rgba(181, 98, 46, 0.30)',
    divider: 'rgba(74, 52, 32, 0.09)',
    rowFill: 'rgba(255, 251, 244, 0.62)',
    rowFillPressed: 'rgba(244, 235, 222, 0.74)',
  },
  dark: {
    card: 'rgba(255, 255, 255, 0.09)',
    cardBorder: 'rgba(255, 255, 255, 0.17)',
    shadow: '#000000',
    ink: '#F6F4F0',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    accent: '#E0A672',
    accentTint: 'rgba(255, 255, 255, 0.07)',
    accentBorder: 'rgba(216, 155, 102, 0.38)',
    divider: 'rgba(255, 255, 255, 0.14)',
    rowFill: 'rgba(255, 255, 255, 0.09)',
    rowFillPressed: 'rgba(255, 255, 255, 0.17)',
  },
};

type Props = {
  colors: FeelingCardColors;
  // Reuses Home's openPlace → sets the verse target, marks last-read, and jumps
  // to the Bible tab at the passage. Read-in-full, no new screen.
  onReadInFull: (passage: FeelingPassage) => void;
};

function refOf(p: FeelingPassage): string {
  const span = p.verseEnd && p.verseEnd > p.verse ? `-${p.verseEnd}` : '';
  return `${p.bookName} ${p.chapter}:${p.verse}${span}`;
}

// Remembers the last passage shown per feeling (for the app's lifetime) so that
// reopening a feeling alternates to a different verse instead of always leading
// with the same one. Starts undefined → the first visit shows passages[0].
const lastShownIdx: Record<string, number> = {};

function Eyebrow({ tint, ink, text }: { tint: string; ink: string; text: string }) {
  return (
    <View style={styles.eyebrowRow}>
      <View style={[styles.tick, { backgroundColor: tint }]} />
      <Text style={[styles.eyebrow, { color: ink }]}>{text}</Text>
    </View>
  );
}

export default function FeelingCard({ colors: c, onReadInFull }: Props) {
  const [selected, setSelected] = useState<Feeling | null>(null);
  const [passageIdx, setPassageIdx] = useState(0);
  const [showMore, setShowMore] = useState(false);

  // The curated verses are KJV; show them in the app's current translation.
  const [translation] = useTranslation();
  const currentPassage = selected ? selected.passages[passageIdx] : null;
  const verseText = usePassageText(currentPassage, currentPassage?.verseText ?? '', translation);
  const prayerKey = JSON.stringify([selected?.id, currentPassage?.bookId, currentPassage?.chapter, currentPassage?.verse, currentPassage?.verseEnd, translation]);
  const { value: prayer, loading: prayerLoading, error: prayerError, reset: resetPrayer, run: generatePrayer } = useKeyedAsyncResult(prayerKey);

  // Under a non-KJV translation a feeling's verse must be fetched, so without this
  // its bundled KJV would paint first and then visibly swap to the translation a
  // network beat later. Warm the visible feelings' chapters up front (KJV needs no
  // fetch, so it pays nothing) — by tap time the verse resolves from cache and shows
  // in the right translation on the first frame. prefetchChapters dedupes and skips
  // anything already cached, so re-running on expand/selection is cheap.
  useEffect(() => {
    if (translation === 'kjv') return;
    const feelings = showMore ? [...CORE_FEELINGS, ...MORE_FEELINGS] : CORE_FEELINGS;
    prefetchChapters(
      feelings.map(f => ({ bookId: f.passages[0].bookId, chapter: f.passages[0].chapter })),
      translation,
    );
  }, [translation, showMore]);

  function pickFeeling(f: Feeling) {
    Haptics.selectionAsync();
    // First visit leads with passages[0]; later visits rotate to the next verse.
    const next = f.id in lastShownIdx ? (lastShownIdx[f.id] + 1) % f.passages.length : 0;
    lastShownIdx[f.id] = next;
    setSelected(f);
    setPassageIdx(next);
    resetPrayer();
    // Warm this feeling's other passages too, so "Show another" lands in the right
    // translation without a swap (the lead chapter was already warmed on mount).
    if (translation !== 'kjv') {
      prefetchChapters(
        f.passages.map(p => ({ bookId: p.bookId, chapter: p.chapter })),
        translation,
      );
    }
  }

  function showAnother() {
    if (!selected) return;
    Haptics.selectionAsync();
    const next = (passageIdx + 1) % selected.passages.length;
    lastShownIdx[selected.id] = next;
    setPassageIdx(next);
    resetPrayer();
  }

  function close() {
    Haptics.selectionAsync();
    setSelected(null);
    resetPrayer();
  }

  async function prayWith(passage: FeelingPassage) {
    if (prayerLoading || !selected) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const heart = `I'm feeling ${selected.label.toLowerCase()}. Help me respond honestly to what I just read.`;
    const generated = await generatePrayer(() => generateQuickPrayer(
      heart,
      verseText,
      {
        bookId: passage.bookId,
        chapter: passage.chapter,
        verseStart: passage.verse,
        verseEnd: passage.verseEnd ?? passage.verse,
      },
      translation,
    ), 'Could not write a prayer right now. Please try again.');
    if (generated) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  const cardStyle = [
    styles.card,
    { backgroundColor: c.rowFill, borderColor: c.cardBorder, shadowColor: c.shadow },
  ];

  // ── Chip view: the card IS the chips. Taps only, no text field. ──
  if (!selected) {
    const chips = showMore ? [...CORE_FEELINGS, ...MORE_FEELINGS] : CORE_FEELINGS;
    return (
      <View style={cardStyle}>
        {/* The eyebrow asks the question itself; the italic "Tap what you're
            carrying" hint was a redundant affordance line (Aug 29). */}
        <Eyebrow tint={c.accent} ink={c.ink3} text="HOW ARE YOU TODAY?" />
        <View style={styles.chipWrap}>
          {chips.map(f => (
            <Pressable
              key={f.id}
              onPress={() => pickFeeling(f)}
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: pressed ? c.rowFillPressed : c.card, borderColor: c.cardBorder },
              ]}
            >
              <Text style={[styles.chipText, { color: c.ink2 }]}>{f.label}</Text>
            </Pressable>
          ))}
          {!showMore && (
            <Pressable
              onPress={() => { Haptics.selectionAsync(); setShowMore(true); }}
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: pressed ? c.accentTint : 'transparent', borderColor: c.accentBorder },
              ]}
            >
              <Text style={[styles.chipText, { color: c.accent }]}>Something else</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  // ── Result view: one passage, one quiet line, two light actions. ──
  const passage = selected.passages[passageIdx];
  return (
    <View style={cardStyle}>
      <View style={styles.resultHead}>
        <Eyebrow tint={c.accent} ink={c.ink3} text={selected.label.toUpperCase()} />
        <Pressable onPress={close} hitSlop={12} style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
          <Text style={[styles.closeGlyph, { color: c.ink3 }]}>×</Text>
        </Pressable>
      </View>

      <Animated.View key={`${selected.id}-${passageIdx}`} entering={FadeIn.duration(220)}>
        <WrapText text={quoteVerse(verseText)} style={[styles.verse, { color: c.ink }]} />
        <Text style={[styles.ref, { color: c.ink4 }]}>{refOf(passage).toUpperCase()}</Text>

        <View style={[styles.rule, { backgroundColor: c.divider }]} />
        <WrapText text={passage.context} style={[styles.context, { color: c.ink2 }]} />

        {prayer && <WrapText text={prayer} style={[styles.prayer, { color: c.ink2 }]} />}
        {prayerError && <WrapText text={prayerError} style={[styles.prayerError, { color: c.accent }]} />}

        <Pressable
          onPress={() => onReadInFull(passage)}
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: c.accentTint, borderColor: c.accentBorder, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Text style={[styles.ctaText, { color: c.accent }]}>Read in full</Text>
          <Text style={[styles.ctaArrow, { color: c.accent }]}>&rarr;</Text>
        </Pressable>

        <View style={styles.subActions}>
          <Pressable
            onPress={() => prayWith(passage)}
            hitSlop={8}
            disabled={prayerLoading}
            style={({ pressed }) => [styles.link, { opacity: pressed ? 0.5 : 1 }]}
          >
            {prayerLoading ? (
              <SelahSpinner size={20} color={c.accent} />
            ) : (
              <Text style={[styles.linkText, { color: c.accent }]}>{prayer ? 'Pray again' : 'Pray with this'}</Text>
            )}
          </Pressable>
          {selected.passages.length > 1 && (
            <Pressable onPress={showAnother} hitSlop={8} style={({ pressed }) => [styles.link, { opacity: pressed ? 0.5 : 1 }]}>
              <Text style={[styles.linkText, { color: c.ink3 }]}>Show another</Text>
            </Pressable>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingTop: 17,
    paddingBottom: 17,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 0,
  },

  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  tick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  eyebrow: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.4,
  },
  // Chips
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 15,
  },
  chip: {
    paddingHorizontal: 15,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },

  // Result
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
    marginTop: -6,
  },
  closeGlyph: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 24,
    lineHeight: 26,
    includeFontPadding: false,
  },
  verse: {
    // Shares its size and the darker primary ink with the "worth returning to"
    // card's verse (threadQuote) so the two cards read as one family.
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18,
    lineHeight: 27,
    marginTop: 13,
  },
  ref: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 1.8,
    marginTop: 10,
  },
  rule: {
    height: 1,
    marginTop: 16,
  },
  context: {
    // Matches the "worth returning to" card's generated explanation (devotionalText):
    // upright Newsreader reads far easier than the old italic for a full line of prose.
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 27,
    marginTop: 14,
  },
  prayer: {
    // Upright Newsreader to match the explanation and the "worth returning to"
    // card — easier to read than italic for a full generated paragraph.
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16.5,
    lineHeight: 27,
    marginTop: 16,
  },
  prayerError: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
  },
  cta: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 18,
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
  subActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginTop: 14,
  },
  link: {
    paddingVertical: 2,
  },
  linkText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 14,
    letterSpacing: 0.2,
  },
});
