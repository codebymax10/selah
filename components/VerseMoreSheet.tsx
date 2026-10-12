import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import WrapText from '@/components/WrapText';
import { Colors } from '@/constants/Colors';
import { quoteVerse } from '@/lib/quoteVerse';

// The verse popup's "More": put the selected verse on the iOS Verse widget
// (Lock Screen or Home Screen — each keeps its own) or copy it. Apps can't
// change a widget's settings, so after setting one the sheet says how to point
// the widget at "Chosen in Selah" if it isn't already. The parent remounts it
// (a new key) on each opening, so it always starts on the menu.

export type WidgetPlace = 'lock' | 'home';

type Props = {
  visible: boolean;
  colors: typeof Colors[keyof typeof Colors];
  bottomInset: number;
  /** "John 3:16-17 · NLT" */
  reference: string;
  text: string;
  onSetWidget: (place: WidgetPlace) => Promise<void>;
  onCopy: () => Promise<void>;
  onClose: () => void;
};

const HOW_TO: Record<WidgetPlace, { title: string; body: string }> = {
  lock: {
    title: 'Set for your Lock Screen',
    body: 'It shows on the Selah Verse widget when it’s set to Chosen in Selah. To change that, touch and hold your Lock Screen, tap Customize, tap the widget, and pick Chosen in Selah.',
  },
  home: {
    title: 'Set for your Home Screen',
    body: 'It shows on the Selah Verse widget when it’s set to Chosen in Selah. To change that, touch and hold the widget, tap Edit Widget, and pick Chosen in Selah.',
  },
};

export default function VerseMoreSheet({
  visible, colors, bottomInset, reference, text, onSetWidget, onCopy, onClose,
}: Props) {
  const [setFor, setSetFor] = useState<WidgetPlace | null>(null);
  const [copied, setCopied] = useState(false);
  // One action at a time: a double tap mustn't write or copy twice.
  const busy = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A pending auto-close dies with the sheet (closed some other way, or gone).
  useEffect(() => {
    if (visible) return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, [visible]);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  async function setWidget(place: WidgetPlace) {
    if (busy.current) return;
    busy.current = true;
    try {
      await onSetWidget(place);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSetFor(place);
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      busy.current = false;
    }
  }

  async function copy() {
    if (busy.current || copied) return;
    busy.current = true;
    try {
      await onCopy();
      Haptics.selectionAsync();
      setCopied(true);
      closeTimer.current = setTimeout(onClose, 650);
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      busy.current = false;
    }
  }

  const row = (icon: keyof typeof Ionicons.glyphMap, label: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.accentSubtle : 'transparent' }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.accentSubtle }]}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: bottomInset + 16 }]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.tabBarBorder }]} />

          <Text style={[styles.reference, { color: colors.accent }]}>{reference.toUpperCase()}</Text>
          <WrapText text={quoteVerse(text)} style={[styles.verse, { color: colors.text }]} maxLines={3} />

          <View style={[styles.divider, { backgroundColor: colors.tabBarBorder }]} />

          {setFor ? (
            <View style={styles.done}>
              <View style={styles.doneHead}>
                <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
                <Text style={[styles.doneTitle, { color: colors.text }]}>{HOW_TO[setFor].title}</Text>
              </View>
              <WrapText text={HOW_TO[setFor].body} style={[styles.doneBody, { color: colors.textSecondary }]} />
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.doneButton, { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={[styles.doneButtonLabel, { color: colors.surface }]}>Done</Text>
              </Pressable>
            </View>
          ) : (
            <View>
              {Platform.OS === 'ios' && (
                <>
                  {row('lock-closed-outline', 'Set as Lock Screen widget', () => setWidget('lock'))}
                  {row('phone-portrait-outline', 'Set as Home Screen widget', () => setWidget('home'))}
                </>
              )}
              {row(copied ? 'checkmark' : 'copy-outline', copied ? 'Copied' : 'Copy verse', copy)}
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.26)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 10,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 14,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 18,
  },
  reference: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  verse: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 17,
    lineHeight: 24,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 18,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderRadius: 14,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  done: {
    paddingTop: 8,
    gap: 10,
  },
  doneHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  doneTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  doneBody: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  doneButton: {
    marginTop: 8,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
