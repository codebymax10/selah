import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { dayKey, type StreakDetails } from '@/lib/useStreak';

// The app is light-locked. Premium light here means CONTRAST, not pale-on-pale:
// deep espresso numerals, bronze-gilt furniture (labels, rules, the today ring),
// terracotta as the one live accent, and warmth carried by real material — the
// kept days are little fired-clay beads, not hollow form rings.
const c = {
  backdrop: 'rgba(32, 22, 12, 0.48)',
  cardBase: '#FCF7EF',
  plate: ['#FFFEFB', '#FBF4E9', '#F3E8D5'] as [string, string, string],
  giltFrame: 'rgba(166, 120, 62, 0.32)',
  espresso: '#2A1A0E', // high-contrast ink for the numerals
  espresso2: '#6E5A43',
  bronze: '#A6783E', // gilt furniture: kickers, labels, rules
  terracotta: '#B5622E', // the live accent + actions
  bead: ['#CE8049', '#A24E1D'] as [string, string], // a lit, fired-clay day
  beadShadow: 'rgba(120, 58, 22, 0.45)',
  dotOff: '#E7D8BF', // an unlit day — warm, deliberate, never grey
  todayRing: 'rgba(166, 120, 62, 0.9)',
  divider: 'rgba(166, 120, 62, 0.26)',
} as const;

// Sunday-first weekday initials, indexed by Date.getDay().
const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Props = {
  visible: boolean;
  onClose: () => void;
  details: StreakDetails;
};

// A quiet record of a kept rhythm, on the app's luminous plate. The streak is the
// hero; the week below it is the evidence; the lifetime record sits under a gilt
// rule. Restrained, but with real contrast and material so it reads as crafted.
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
          <LinearGradient colors={c.plate} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />

          {/* Focal: the number centered on its own line, the unit beneath it,
              so the hero sits dead-center under the kicker. */}
          {current > 0 ? (
            <>
              <Text style={styles.kicker}>CURRENT STREAK</Text>
              <Text style={styles.amount}>{current}</Text>
              <Text style={styles.amountUnit}>{unit}</Text>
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

          {/* This week — fired-clay beads for the days kept. */}
          <View style={styles.week}>
            {week.map((d, i) => (
              <View key={i} style={styles.weekCol}>
                <View style={[styles.beadWrap, d.isToday && styles.beadWrapToday]}>
                  {d.active ? (
                    <LinearGradient
                      colors={c.bead}
                      start={{ x: 0.3, y: 0 }}
                      end={{ x: 0.7, y: 1 }}
                      style={styles.bead}
                    />
                  ) : (
                    <View style={styles.beadOff} />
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
    maxWidth: 340,
    backgroundColor: c.cardBase,
    borderRadius: 30,
    paddingTop: 32,
    paddingBottom: 10,
    paddingHorizontal: 26,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.giltFrame,
    shadowColor: '#1A1006',
    shadowOpacity: 0.28,
    shadowRadius: 44,
    shadowOffset: { width: 0, height: 24 },
    elevation: 18,
  },

  // Focal — kicker, then the number centered alone, then the unit.
  kicker: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 3,
    color: c.bronze,
    marginBottom: 6,
  },
  amount: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 66,
    lineHeight: 74,
    letterSpacing: -1.5,
    color: c.espresso,
    textAlign: 'center',
    includeFontPadding: false,
  },
  amountUnit: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 17,
    letterSpacing: 0.3,
    color: c.espresso2,
    textAlign: 'center',
    marginTop: 2,
    includeFontPadding: false,
  },
  headline: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 27,
    lineHeight: 32,
    letterSpacing: -0.4,
    color: c.espresso,
    textAlign: 'center',
    marginTop: 14,
  },
  sub: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15.5,
    lineHeight: 23,
    color: c.espresso2,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 6,
  },

  // This week — fired-clay beads
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginTop: 34,
    paddingHorizontal: 2,
  },
  weekCol: {
    alignItems: 'center',
    gap: 11,
  },
  beadWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  beadWrapToday: {
    borderColor: c.todayRing,
  },
  bead: {
    width: 18,
    height: 18,
    borderRadius: 9,
    shadowColor: c.beadShadow,
    shadowOpacity: 0.55,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  beadOff: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: c.dotOff,
  },
  weekLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 12,
    color: c.espresso2,
    includeFontPadding: false,
  },
  weekLabelToday: {
    color: c.terracotta,
  },

  // Lifetime record
  stats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 34,
    paddingTop: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.divider,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 38,
    backgroundColor: c.divider,
  },
  statNum: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 28,
    lineHeight: 33,
    color: c.espresso,
    includeFontPadding: false,
  },
  statLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: c.bronze,
    marginTop: 6,
  },

  // Footer
  done: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 18,
    marginTop: 16,
  },
  doneLabel: {
    fontFamily: 'Newsreader_600SemiBold',
    fontSize: 15.5,
    letterSpacing: 0.4,
    color: c.terracotta,
  },
});
