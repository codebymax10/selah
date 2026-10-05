import { Modal, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import WrapText from '@/components/WrapText';

// "Show me how" from Home's widget card. iOS gives apps no way to add a widget
// for the reader, so this is the next best thing: the three steps, on the same
// lifted ivory plate as the streak record (components/StreakModal).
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
  terracotta: string;
  shadow: string;
};

const PAL: Record<'light' | 'dark', Pal> = {
  light: {
    backdrop: 'rgba(20, 14, 8, 0.42)',
    vessel: ['#FFFDF8', '#FCF6EC', '#FAF3E5'],
    topSheen: ['rgba(255, 255, 255, 0.6)', 'rgba(255, 255, 255, 0)'],
    frame: 'rgba(168, 133, 74, 0.50)',
    edge: 'rgba(120, 80, 40, 0.17)',
    edgeLight: 'rgba(255, 255, 255, 0.7)',
    gilt: '#A37E40',
    giltSoft: 'rgba(168, 133, 74, 0.30)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    terracotta: '#B5622E',
    shadow: '#7A4E22',
  },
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
    terracotta: '#E0A672',
    shadow: '#000000',
  },
};

const STEPS = [
  'Touch and hold an empty spot on your Home Screen until the apps jiggle.',
  'Tap Edit in the top corner, then Add Widget. (On iOS 17, tap +.)',
  'Find Selah, choose a size, and tap Add Widget.',
];

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function WidgetGuideModal({ visible, onClose }: Props) {
  const scheme = useColorScheme() ?? 'light';
  const c = PAL[scheme];
  const styles = STYLES[scheme];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.lift} onPress={() => {}}>
          <View style={styles.clip}>
            <LinearGradient colors={c.vessel} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={c.topSheen} locations={[0, 1]} style={styles.sheen} pointerEvents="none" />
            <View style={styles.edgeLight} pointerEvents="none" />
            <View style={styles.frame} pointerEvents="none" />

            <View style={styles.body}>
              <View style={styles.dateline}>
                <View style={styles.datelineTick} />
                <Text style={styles.datelineText}>ADD A WIDGET</Text>
              </View>
              <Text style={styles.headline}>On your Home Screen</Text>

              <View style={styles.steps}>
                {STEPS.map((step, i) => (
                  <View key={i} style={styles.step}>
                    <Text style={styles.stepNum}>{i + 1}</Text>
                    <WrapText text={step} style={styles.stepText} />
                  </View>
                ))}
              </View>

              <View style={styles.lock}>
                <Text style={styles.lockLabel}>LOCK SCREEN</Text>
                <WrapText
                  text="Touch and hold your Lock Screen, tap Customize, then tap the space under the clock and choose Selah."
                  style={styles.lockText}
                />
              </View>

              <Pressable style={styles.done} onPress={onClose} hitSlop={8}>
                <Text style={styles.doneLabel}>Got it</Text>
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
      paddingHorizontal: 28,
    },
    lift: {
      width: '100%',
      maxWidth: 360,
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
    },
    dateline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 9,
      marginBottom: 12,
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
    headline: {
      fontFamily: 'Newsreader_300Light',
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.4,
      color: c.ink,
      textAlign: 'center',
    },
    steps: {
      marginTop: 24,
      gap: 16,
    },
    step: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 14,
    },
    stepNum: {
      width: 14,
      fontFamily: 'Newsreader_500Medium',
      fontSize: 17,
      lineHeight: 22,
      color: c.terracotta,
      textAlign: 'center',
      includeFontPadding: false,
    },
    stepText: {
      flex: 1,
      fontFamily: 'Newsreader_400Regular',
      fontSize: 15.5,
      lineHeight: 22,
      color: c.ink2,
    },
    lock: {
      marginTop: 24,
      paddingTop: 20,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.giltSoft,
    },
    lockLabel: {
      fontFamily: 'Newsreader_500Medium',
      fontSize: 10,
      letterSpacing: 1.8,
      color: c.gilt,
    },
    lockText: {
      fontFamily: 'Newsreader_400Regular',
      fontSize: 15,
      lineHeight: 21.5,
      color: c.ink2,
      marginTop: 8,
    },
    done: {
      alignSelf: 'stretch',
      alignItems: 'center',
      paddingVertical: 18,
      marginTop: 12,
    },
    doneLabel: {
      fontFamily: 'Newsreader_600SemiBold',
      fontSize: 15,
      letterSpacing: 0.4,
      color: c.terracotta,
    },
  });

const STYLES = { light: makeStyles(PAL.light), dark: makeStyles(PAL.dark) };
