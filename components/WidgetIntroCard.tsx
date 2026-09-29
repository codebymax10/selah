import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import WrapText from '@/components/WrapText';

// Home's one-time "Selah on your Home Screen" card (who sees it when: see
// lib/widgets/widgetIntroRule). Same card family — and the same quiet,
// type-only voice — as the verse card below it.

export type WidgetIntroCardColors = {
  rowFill: string;
  cardBorder: string;
  shadow: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentTint: string;
  accentBorder: string;
};

type Props = {
  colors: WidgetIntroCardColors;
  onShowMe: () => void;
  onClose: () => void;
};

export default function WidgetIntroCard({ colors: p, onShowMe, onClose }: Props) {
  return (
    <View style={[styles.card, { backgroundColor: p.rowFill, borderColor: p.cardBorder, shadowColor: p.shadow }]}>
      <View style={styles.head}>
        <View style={styles.eyebrowRow}>
          <View style={[styles.tick, { backgroundColor: p.accent }]} />
          <Text style={[styles.eyebrow, { color: p.ink3 }]}>NEW · WIDGETS</Text>
        </View>
        <Pressable
          onPress={() => { Haptics.selectionAsync(); onClose(); }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Text style={[styles.closeGlyph, { color: p.ink3 }]}>×</Text>
        </Pressable>
      </View>

      <WrapText text="Selah on your Home Screen" style={[styles.title, { color: p.ink }]} />
      <WrapText
        text="A verse chosen for you each day, or one you pick yourself, and your journey’s progress, right on your Home Screen and Lock Screen."
        style={[styles.body, { color: p.ink2 }]}
      />

      <Pressable
        onPress={() => { Haptics.selectionAsync(); onShowMe(); }}
        style={({ pressed }) => [
          styles.cta,
          { backgroundColor: p.accentTint, borderColor: p.accentBorder, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Text style={[styles.ctaText, { color: p.accent }]}>Show me how</Text>
        <Text style={[styles.ctaArrow, { color: p.accent }]}>&rarr;</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 0,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  close: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
    marginTop: -4,
  },
  closeGlyph: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 24,
    lineHeight: 26,
    includeFontPadding: false,
  },
  title: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 21,
    lineHeight: 27,
    marginTop: 12,
  },
  body: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15.5,
    lineHeight: 23,
    marginTop: 6,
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
    marginTop: 16,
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
});
