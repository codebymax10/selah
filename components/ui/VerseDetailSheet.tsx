import React from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';

interface Props {
  visible: boolean;
  reference: string;       // e.g. "Philippians 1:2"
  verseText: string;
  highlightColor?: string; // if this came from a highlight
  noteText?: string;       // if this came from a note
  onReadChapter: () => void;
  onClose: () => void;
}

export default function VerseDetailSheet({
  visible,
  reference,
  verseText,
  highlightColor,
  noteText,
  onReadChapter,
  onClose,
}: Props) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();

  const cleanText = verseText.trim().replace(/\s*\n\s*/g, ' ');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.tabBarBorder }]}>
          <View style={styles.headerSide} />
          <Text style={[styles.headerRef, { color: colors.text }]}>{reference}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={[styles.headerSide, { alignItems: 'flex-end' }]}>
            <Text style={[styles.headerClose, { color: colors.accent }]}>Done</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Highlight strip */}
          {highlightColor && (
            <View style={[styles.highlightStrip, { backgroundColor: highlightColor + '30', borderLeftColor: highlightColor }]}>
              <Ionicons name="color-fill-outline" size={13} color={highlightColor} />
              <Text style={[styles.highlightLabel, { color: highlightColor }]}>Highlight</Text>
            </View>
          )}

          {/* Verse text */}
          <Text style={[styles.verseText, { color: colors.text }]}>
            {'"'}{cleanText}{'"'}
          </Text>

          {/* Note callout */}
          {noteText && (
            <View style={[styles.noteBox, { backgroundColor: colors.surface, borderLeftColor: '#87A082' }]}>
              <View style={styles.noteBoxHeader}>
                <Ionicons name="pencil-outline" size={13} color="#87A082" />
                <Text style={[styles.noteBoxLabel, { color: '#87A082' }]}>Your note</Text>
              </View>
              <Text style={[styles.noteBoxText, { color: colors.text }]}>{noteText}</Text>
            </View>
          )}
        </ScrollView>

        {/* Read chapter button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: colors.tabBarBorder }]}>
          <Pressable
            onPress={onReadChapter}
            style={({ pressed }) => [styles.readBtn, { backgroundColor: colors.accent, opacity: pressed ? 0.82 : 1 }]}
          >
            <Ionicons name="book-outline" size={16} color="#fff" />
            <Text style={styles.readBtnText}>Read full chapter in Bible</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSide: {
    minWidth: 60,
    flexDirection: 'row',
  },
  headerRef: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  headerClose: {
    fontSize: 15,
    fontWeight: '600',
  },

  body: {
    paddingHorizontal: 24,
    paddingTop: 28,
    gap: 20,
  },

  highlightStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderLeftWidth: 3,
  },
  highlightLabel: {
    fontSize: 12,
    fontWeight: '600',
  },

  verseText: {
    fontSize: 22,
    lineHeight: 36,
    fontFamily: 'SourceSerif4_400Regular',
  },

  noteBox: {
    borderRadius: 12,
    borderLeftWidth: 3,
    padding: 16,
    gap: 8,
  },
  noteBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  noteBoxLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  noteBoxText: {
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'SourceSerif4_400Regular',
  },

  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  readBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  readBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
