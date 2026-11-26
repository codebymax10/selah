import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import WrapText from '@/components/WrapText';
import type { JourneyDay } from '@/lib/journey/types';

// A book journey's day, between the title and the complete pill: yesterday's
// thread, the guide's intro, then `children` (the chapter's READ row — it
// opens the chapter in the Bible reader with the guide's marks on it, and Done
// there ticks it), then the guide's wrap-up, and on days that carry one, a
// question to take to Ask. Nothing here calls the AI itself.

export type BookDayPalette = {
  bone: string;
  bone3: string;
  giltLine: string;
  gilt: string;
};

export default function BookDayReading({
  day,
  p,
  children,
  onAsk,
}: {
  day: JourneyDay;
  p: BookDayPalette;
  children: React.ReactNode;
  /** Takes the day's question to Ask; the prompt shows only when set. */
  onAsk?: (question: string) => void;
}) {
  return (
    <View>
      {day.intro ? (
        <WrapText text={day.intro} style={[styles.prose, { color: p.bone }]} />
      ) : null}

      {children}

      {/* The guide's wrap-up: what just happened, and where the story goes next */}
      {day.explanation ? (
        <View style={styles.section}>
          <View style={[styles.rule, { backgroundColor: p.giltLine }]} />
          <WrapText text={day.explanation} style={[styles.prose, styles.wrapUp, { color: p.bone }]} />
        </View>
      ) : null}

      {/* One question a beginner might have now, one tap from an answer. */}
      {day.ask && onAsk ? (
        <Pressable
          onPress={() => onAsk(day.ask!)}
          accessibilityRole="button"
          accessibilityLabel={`Ask Selah: ${day.ask}`}
          style={({ pressed }) => [styles.ask, { borderColor: p.giltLine, opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={styles.askText}>
            <Text style={[styles.askEyebrow, { color: p.gilt }]}>STILL WONDERING? ASK SELAH</Text>
            <WrapText text={day.ask} style={[styles.askQuestion, { color: p.bone }]} />
          </View>
          <Feather name="arrow-up-right" size={18} color={p.gilt} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  prose: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 29, marginTop: 22 },
  wrapUp: { marginTop: 0 },
  section: { marginTop: 30 },
  rule: { height: StyleSheet.hairlineWidth, marginBottom: 22 },
  ask: {
    marginTop: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  askText: { flex: 1 },
  askEyebrow: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 1.4, marginBottom: 5 },
  askQuestion: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 17, lineHeight: 24 },
});
