import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { dayKey, type StreakDetails } from '@/lib/useStreak';

// The app is light-locked, so the palette is fixed. These are the home plate's
// own values — luminous ivory gradient, deep espresso ink, one terracotta glow —
// so the sheet reads as the same elevated object, not a flat dialog.
const c = {
  backdrop: 'rgba(26, 22, 17, 0.52)',
  cardBase: '#FBF6EE',
  plate: ['#FFFDF9', '#FAF3E8', '#F2E8D6'] as [string, string, string],
  giltFrame: 'rgba(181, 98, 46, 0.20)',
  ink: '#33241A',
  ink3: '#83715F',
  ink4: '#A99888',
  accent: '#B5622E',
  dotIdleRing: 'rgba(74, 52, 32, 0.16)',
  todayRing: 'rgba(181, 98, 46, 0.55)',
  divider: 'rgba(74, 52, 32, 0.10)',
} as const;

// Sunday-first weekday initials, indexed by Date.getDay().
const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Props = {
  visible: boolean;
  onClose: () => void;
  details: StreakDetails;
};

// A quiet record of a kept rhythm — built as an elevated, luminous plate so it
// belongs to the same family as the home screen. Minimal by design: one delicate
// mark, the number as the hero, and disciplined negative space around it.
export default function StreakModal({ visible, onClose, details }: Props) {
  const { current, longest, total, activeDays } = details;

  // The rolling last seven days, oldest on the left, today on the right.
  const today = new Date();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return {
      label: WEEKDAY[d.getDay()],
      active: activeDays.has(dayKey(d)),
      isToday: i === 6,
    };
  });

  const unit = current === 1 ? 'day' : 'days';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Stop propagation so taps on the card don't dismiss it. */}
        <Pressable style={styles.card} onPress={() => {}}>
          {/* The luminous plate surface. */}
          <LinearGradient
            colors={c.plate}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />

          {/* A modest, balanced statement — the count and its unit together,
              under a quiet kicker. */}
          {current > 0 ? (
            <>
              <Text style={styles.kicker}>CURRENT STREAK</Text>
              <View style={styles.amountRow}>
                <Text style={styles.amount}>{current}</Text>
                <Text style={styles.amountUnit}>{unit}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.headline}>{total > 0 ? 'Pick it back up' : 'Begin today'}</Text>
              <Text style={styles.sub}>
                {total > 0
                  ? 'Open a verse or save a reflection to start a new rhythm.'
                  : 'Open a verse or save a reflection, and your rhythm begins.'}
              </Text>
            </>
          )}

          {/* The week, as a row of days kept — lit rings, not flat dots. */}
          <View style={styles.week}>
            {week.map((d, i) => (
              <View key={i} style={styles.weekCol}>
                <View style={[styles.dotWrap, d.isToday && styles.dotWrapToday]}>
                  {d.active ? (
                    <View style={styles.dotActive} />
                  ) : (
                    <View style={styles.dotIdle} />
                  )}
                </View>
                <Text style={[styles.weekLabel, d.isToday && styles.weekLabelToday]}>{d.label}</Text>
              </View>
            ))}
          </View>

          {/* Lifetime record — only once there's a history to speak of. */}
          {total > 0 && (
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{longest}</Text>
                <Text style={styles.statLabel}>Longest</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statNum}>{total}</Text>
                <Text style={styles.statLabel}>Total days</Text>
              </View>
            </View>
          )}

          <Pressable style={styles.done} onPress={onClose} hitSlop={8}>
            <Text style={styles.doneLabel}>Done</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: c.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    width: '100%',
    maxWidth: 344,
    backgroundColor: c.cardBase,
    borderRadius: 32,
    paddingTop: 30,
    paddingBottom: 12,
    paddingHorizontal: 26,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.giltFrame,
    shadowColor: '#1A1208',
    shadowOpacity: 0.26,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 22 },
    elevation: 16,
  },

  // Focal — a modest, balanced statement, not a giant numeral.
  kicker: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.6,
    color: c.ink4,
    marginBottom: 12,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
  },
  amount: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 50,
    letterSpacing: -1,
    color: c.ink,
    includeFontPadding: false,
  },
  amountUnit: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 22,
    color: c.ink3,
    includeFontPadding: false,
  },
  headline: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 27,
    lineHeight: 32,
    letterSpacing: -0.4,
    color: c.ink,
    textAlign: 'center',
    marginTop: 18,
  },
  sub: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15.5,
    lineHeight: 23,
    color: c.ink3,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 6,
  },

  // Week strip — lit rings
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginTop: 28,
    paddingHorizontal: 2,
  },
  weekCol: {
    alignItems: 'center',
    gap: 10,
  },
  dotWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  dotWrapToday: {
    borderColor: c.todayRing,
  },
  dotActive: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: c.accent,
    shadowColor: c.accent,
    shadowOpacity: 0.5,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 1 },
  },
  dotIdle: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 1.5,
    borderColor: c.dotIdleRing,
  },
  weekLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 12,
    color: c.ink4,
    includeFontPadding: false,
  },
  weekLabelToday: {
    color: c.accent,
  },

  // Lifetime record
  stats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 26,
    paddingTop: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.divider,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
    backgroundColor: c.divider,
  },
  statNum: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 32,
    lineHeight: 38,
    color: c.ink,
    includeFontPadding: false,
  },
  statLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: c.ink4,
    marginTop: 5,
  },

  // Footer
  done: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 18,
    marginTop: 14,
  },
  doneLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 16,
    letterSpacing: 0.3,
    color: c.ink3,
  },
});
