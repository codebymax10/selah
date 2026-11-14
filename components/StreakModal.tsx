import { Modal, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { dayKey, type StreakDetails } from '@/lib/useStreak';
import WrapText from '@/components/WrapText';

// The streak record, set as a fine edition — the same visual language as the
// journey card and the account prompt: a warm ivory plate inside an inset gilt
// bookplate frame, a dateline eyebrow (terracotta tick + gilt caps), a light-
// serif hero, and terracotta as the one live accent. The kept week reads as a
// ledger — terracotta discs for days kept, open gilt rings for the rest.
type Pal = {
  backdrop: string;
  vessel: [string, string, string];
  topSheen: [string, string];
  frame: string;
  edge: string;
  edgeLight: string;
  gilt: string;
  giltSoft: string;
  ink: string;
  ink2: string;
  ink3: string;
  ink4: string;
  terracotta: string;
  kept: [string, string];
  keptShadow: string;
  shadow: string;
};

const PAL: Record<'light' | 'dark', Pal> = {
  light: {
  backdrop: 'rgba(20, 14, 8, 0.42)',
  // warm ivory page, even top-to-bottom, matched to the journey card's vessel
  vessel: ['#FFFDF8', '#FCF6EC', '#FAF3E5'] as [string, string, string],
  topSheen: ['rgba(255, 255, 255, 0.6)', 'rgba(255, 255, 255, 0)'] as [string, string],
  frame: 'rgba(168, 133, 74, 0.50)', // the inset gilt bookplate
  edge: 'rgba(120, 80, 40, 0.17)', // the outer hairline
  edgeLight: 'rgba(255, 255, 255, 0.7)', // light caught along the top edge
  gilt: '#A37E40', // furniture: eyebrows, labels, rules, the today ring
  giltSoft: 'rgba(168, 133, 74, 0.30)',
  ink: '#33241A', // the hero numeral
  ink2: '#5A4B3B',
  ink3: '#83715F',
  ink4: '#A0876A',
  terracotta: '#B5622E', // the one live accent + the action
  kept: ['#C9743E', '#A8521F'] as [string, string], // a day kept, lit in the brand
  keptShadow: 'rgba(120, 58, 22, 0.45)',
  shadow: '#7A4E22',
},
  // The dark record: the same warm lamp-plate as the journey card's dark
  // vessel — kept days glow terracotta against espresso, gilt stays furniture.
  dark: {
    backdrop: 'rgba(0, 0, 0, 0.6)',
    vessel: ['#2A2825', '#242220', '#1F1D1B'],
    topSheen: ['rgba(255, 255, 255, 0.06)', 'rgba(255, 255, 255, 0)'],
    frame: 'rgba(224, 186, 128, 0.52)',
    edge: 'rgba(0, 0, 0, 0.55)',
    edgeLight: 'rgba(255, 255, 255, 0.10)',
    gilt: '#DFB077',
    giltSoft: 'rgba(224, 186, 128, 0.38)',
    ink: '#F8F4EC',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    terracotta: '#E0A672',
    kept: ['#E0A470', '#C77E45'],
    keptShadow: 'rgba(0, 0, 0, 0.5)',
    shadow: '#000000',
  },
};

// Sunday-first weekday initials, indexed by Date.getDay().
const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Props = {
  visible: boolean;
  onClose: () => void;
  details: StreakDetails;
};

export default function StreakModal({ visible, onClose, details }: Props) {
  const scheme = useColorScheme() ?? 'light';
  const c = PAL[scheme];
  const styles = STYLES[scheme];
  const { current, longest, total, readDays, restDays, readToday, restAvailableToday } = details;

  // The rolling last seven days, oldest on the left, today on the right.
  const today = new Date();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return {
      label: WEEKDAY[d.getDay()],
      active: readDays.has(dayKey(d)),
      rest: restDays.has(dayKey(d)),
      isToday: i === 6,
    };
  });

  const unit = current === 1 ? 'day' : 'days';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* The lifted plate. Shadow lives on the outer Pressable; the clip child
            rounds and contains the gilt frame. (Same construction as the card.) */}
        <Pressable style={styles.lift} onPress={() => {}}>
          <View style={styles.clip}>
            <LinearGradient colors={c.vessel} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={c.topSheen} locations={[0, 1]} style={styles.sheen} pointerEvents="none" />
            <View style={styles.edgeLight} pointerEvents="none" />
            <View style={styles.frame} pointerEvents="none" />

            <View style={styles.body}>
              {/* Dateline — the shared masthead device: terracotta tick + gilt caps. */}
              <View style={styles.dateline}>
                <View style={styles.datelineTick} />
                <Text style={styles.datelineText}>
                  {current > 0 ? 'CURRENT STREAK' : 'YOUR RHYTHM'}
                </Text>
              </View>

              {/* Hero — the kept count in light serif, or a warm invitation back. */}
              {current > 0 ? (
                <>
                  <Text style={styles.amount}>{current}</Text>
                  <Text style={styles.amountUnit}>{unit}</Text>
                </>
              ) : (
                <>
                  <Text style={styles.headline}>{total > 0 ? 'Pick it back up' : 'Begin today'}</Text>
                  <WrapText
                    text={
                      total > 0
                        ? 'Read today’s chapter to start a new streak.'
                        : 'Read today’s chapter, and your streak begins.'
                    }
                    style={styles.sub}
                  />
                </>
              )}

              {/* This week — a ledger of kept days. */}
              <View style={styles.week}>
                {week.map((d, i) => (
                  <View key={i} style={styles.weekCol}>
                    <View style={[styles.markWrap, d.isToday && styles.markWrapToday]}>
                      {d.active ? (
                        <LinearGradient
                          colors={c.kept}
                          start={{ x: 0.3, y: 0 }}
                          end={{ x: 0.7, y: 1 }}
                          style={styles.markKept}
                        />
                      ) : d.rest ? (
                        // A rest day: held, not read — a gilt ring with a small dot.
                        <View style={[styles.markOpen, styles.markRest]}>
                          <View style={styles.markRestDot} />
                        </View>
                      ) : (
                        <View style={styles.markOpen} />
                      )}
                    </View>
                    <Text style={[styles.weekLabel, d.isToday && styles.weekLabelToday]}>{d.label}</Text>
                  </View>
                ))}
              </View>

              {/* The rest-day rule, said once, plainly. */}
              {current > 0 && (
                <WrapText
                  text={
                    readToday
                      ? 'Today is read. One missed day a week won’t break your streak.'
                      : restAvailableToday
                        ? 'Not read yet today. If you miss it, your weekly rest day keeps the streak.'
                        : 'Read today to keep your streak.'
                  }
                  style={styles.restNote}
                />
              )}

              {/* Lifetime record — once there's a history to speak of. */}
              {total > 0 && (
                <View style={styles.stats}>
                  <View style={styles.stat}>
                    <Text style={styles.statNum}>{longest}</Text>
                    <Text style={styles.statLabel}>LONGEST</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statNum}>{total}</Text>
                    <Text style={styles.statLabel}>DAYS READ</Text>
                  </View>
                </View>
              )}

              <Pressable style={styles.done} onPress={onClose} hitSlop={8}>
                <Text style={styles.doneLabel}>Done</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.cardBorder} pointerEvents="none" />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: Pal) =>
  StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: c.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },

  // The plate — built like the journey card: shadow on the lift, the clip child
  // rounds and hides overflow so the inset frame stays crisp at the corners.
  lift: {
    width: '100%',
    maxWidth: 348,
    borderRadius: 26,
    shadowColor: c.shadow,
    shadowOpacity: 0.26,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 22 },
    elevation: 16,
  },
  clip: {
    borderRadius: 26,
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
    backgroundColor: c.edgeLight,
  },
  frame: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    bottom: 14,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.frame,
  },
  cardBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.edge,
  },
  body: {
    paddingHorizontal: 32,
    paddingTop: 36,
    paddingBottom: 14,
    alignItems: 'center',
  },

  // Dateline — the shared masthead device.
  dateline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 14,
  },
  datelineTick: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: c.terracotta,
  },
  datelineText: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10.5,
    letterSpacing: 2.6,
    color: c.gilt,
    includeFontPadding: false,
  },

  // Hero — the kept count, set light like a fine title page.
  amount: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 72,
    lineHeight: 78,
    letterSpacing: -1.5,
    color: c.ink,
    textAlign: 'center',
    includeFontPadding: false,
  },
  amountUnit: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 17,
    letterSpacing: 0.3,
    color: c.ink2,
    textAlign: 'center',
    marginTop: 4,
    includeFontPadding: false,
  },
  headline: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: c.ink,
    textAlign: 'center',
    marginTop: 4,
  },
  sub: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15.5,
    lineHeight: 23,
    color: c.ink2,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 6,
  },

  // This week — terracotta discs for days kept, open gilt rings for the rest.
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginTop: 32,
    paddingHorizontal: 2,
  },
  weekCol: {
    alignItems: 'center',
    gap: 11,
  },
  markWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  markWrapToday: {
    borderColor: c.gilt,
  },
  markKept: {
    width: 16,
    height: 16,
    borderRadius: 8,
    shadowColor: c.keptShadow,
    shadowOpacity: 0.55,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  markOpen: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: c.giltSoft,
  },
  markRest: { borderColor: c.gilt, alignItems: 'center', justifyContent: 'center' },
  markRestDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: c.gilt },
  restNote: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 20,
    color: c.ink3,
    textAlign: 'center',
    marginTop: 14,
    alignSelf: 'stretch',
  },
  weekLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11.5,
    color: c.ink3,
    includeFontPadding: false,
  },
  weekLabelToday: {
    color: c.terracotta,
  },

  // Lifetime record — under a gilt hairline rule.
  stats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 30,
    paddingTop: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.giltSoft,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
    backgroundColor: c.giltSoft,
  },
  statNum: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 29,
    lineHeight: 34,
    color: c.ink,
    includeFontPadding: false,
  },
  statLabel: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 10,
    letterSpacing: 1.8,
    color: c.gilt,
    marginTop: 6,
  },

  // Footer — a quiet terracotta close.
  done: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 18,
    marginTop: 14,
  },
  doneLabel: {
    fontFamily: 'Newsreader_600SemiBold',
    fontSize: 15,
    letterSpacing: 0.4,
    color: c.terracotta,
  },
});

const STYLES = { light: makeStyles(PAL.light), dark: makeStyles(PAL.dark) };
