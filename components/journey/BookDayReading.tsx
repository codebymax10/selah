import React from 'react';
import { StyleSheet, View } from 'react-native';
import WrapText from '@/components/WrapText';
import type { JourneyDay } from '@/lib/journey/types';

// A book journey's day, between the title and the complete pill: yesterday's
// thread, the guide's intro, then `children` (the chapter's READ row — it
// opens the chapter in the Bible reader with the guide's marks on it, and Done
// there ticks it), then the guide's wrap-up. Nothing here calls the AI.

export type BookDayPalette = {
  bone: string;
  bone3: string;
  giltLine: string;
};

export default function BookDayReading({
  day,
  p,
  children,
}: {
  day: JourneyDay;
  p: BookDayPalette;
  children: React.ReactNode;
}) {
  return (
    <View>
      {day.recap ? (
        <WrapText text={day.recap} style={[styles.recap, { color: p.bone3 }]} />
      ) : null}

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
    </View>
  );
}

const styles = StyleSheet.create({
  recap: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15.5,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 14,
    marginHorizontal: 8,
  },
  prose: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, lineHeight: 29, marginTop: 22 },
  wrapUp: { marginTop: 0 },
  section: { marginTop: 30 },
  rule: { height: StyleSheet.hairlineWidth, marginBottom: 22 },
});
