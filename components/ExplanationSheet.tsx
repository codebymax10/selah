import { useNotificationPrimeOnDismiss } from '@/lib/notifications/NotificationPrimeProvider';
import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeInsets } from '@/lib/useSafeInsets';
import Animated, {
  Easing,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import WrapText from '@/components/WrapText';
import SelahSpinner from '@/components/SelahSpinner';
import { AccountUpsellModal } from '@/components/AccountUpsellModal';
import type { Colors } from '@/constants/Colors';
import type { Translation } from '@/constants/BibleBooks';
import { chatAboutBiblePassage, parseExplanationSections, type BibleChatMessage } from '@/lib/bibleExplain';
import type { ScriptureSourcePayload } from '@/lib/openRouterProxy';

type SheetColors = (typeof Colors)[keyof typeof Colors];

const IS_ANDROID = Platform.OS === 'android';

// Tappable first questions for the reader's Chat, so an empty chat never asks
// the reader to come up with something cold.
const CHAT_STARTERS = [
  'What was going on when this was written?',
  'What does this mean in simple words?',
  'How could I live this out this week?',
];

// The AI explanation screen — one component so the Bible reader (live
// generation) and the Library (a saved explanation) present the exact same
// sheet: header with save bookmark + close, hero card, the reading (one card
// per section), and the Ask-anything follow-up chat. The chat is owned here;
// loading/error state belongs to the caller (the Library never loads, so it
// just omits them). In 'chat' mode the sheet is only the hero card and the
// chat, open from the start — the reader's Chat action.
export type ExplanationSheetProps = {
  visible: boolean;
  onClose: () => void;
  colors: SheetColors;
  mode?: 'explain' | 'chat';
  kind: 'chapter' | 'verse';
  reference: string;
  preview: string;
  // The warm reading; empty while loading or on error.
  reading: string;
  loading?: boolean;
  // Spinner fill-mode handshake (see SelahSpinner): the caller flips
  // `spinnerDone` when the text is ready and reveals it in `onSpinnerDone`
  // once the ring has swept shut.
  spinnerDone?: boolean;
  onSpinnerDone?: () => void;
  error?: string | null;
  onRetry?: () => void;
  saved: boolean;
  onToggleSave: () => void;
  // Context sent with each chat message.
  passageText: string;
  translation: Translation;
  source?: ScriptureSourcePayload;
  readerName?: string | null;
  // Seeds the chat when reopening a saved explanation (the box starts open
  // when history exists).
  initialChat?: BibleChatMessage[];
  // Fires after each completed question+answer exchange with the full
  // transcript, so the caller can persist it on the saved item.
  onChatUpdate?: (messages: BibleChatMessage[]) => void;
};

export default function ExplanationSheet({
  visible,
  onClose,
  colors,
  mode = 'explain',
  kind,
  reference,
  preview,
  reading,
  loading = false,
  spinnerDone = false,
  onSpinnerDone,
  error = null,
  onRetry,
  saved,
  onToggleSave,
  passageText,
  translation,
  source,
  readerName,
  initialChat,
  onChatUpdate,
}: ExplanationSheetProps) {
  const insets = useSafeInsets();
  const notificationPrime = useNotificationPrimeOnDismiss(visible);
  function close() {
    if (visible && reading.trim() && !loading && !error) {
      notificationPrime.request('explanation_closed');
    }
    onClose();
  }

  // Keep the Ask-anything input (the last thing in the sheet) above the
  // keyboard: ease a bottom pad in and pin the scroll to the end for each
  // frame of it, so it glides rather than snapping. useAnimatedKeyboard can't
  // drive this — inside an RN Modal the IME insets go to the Modal's own
  // window, so the hook never reports a height. Android edge-to-edge never
  // resizes the window, and on iOS a KeyboardAvoidingView in a pageSheet
  // measures itself against the sheet, not the screen, so it under-pads by the
  // sheet's top offset and never scrolls — both platforms use this pad. The
  // sheet's bottom is the screen's bottom, so the full keyboard height is the
  // overlap; iOS uses the will-events to move with its keyboard.
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const keyboardHeight = useSharedValue(0);
  useEffect(() => {
    // Only while the sheet is open: a mounted-but-hidden sheet reacting to a
    // keyboard elsewhere (Ask, notes) scrolled an unmounted ref.
    if (!visible) {
      keyboardHeight.value = 0;
      return;
    }
    const show = Keyboard.addListener(IS_ANDROID ? 'keyboardDidShow' : 'keyboardWillShow', e => {
      keyboardHeight.value = withTiming(e.endCoordinates.height, {
        duration: IS_ANDROID ? 180 : e.duration || 250,
        easing: Easing.out(Easing.cubic),
      });
    });
    const hide = Keyboard.addListener(IS_ANDROID ? 'keyboardDidHide' : 'keyboardWillHide', e => {
      keyboardHeight.value = withTiming(0, {
        duration: IS_ANDROID ? 160 : e.duration || 250,
        easing: Easing.out(Easing.cubic),
      });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [keyboardHeight, visible]);
  const keyboardPad = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeight.value,
  }));
  useAnimatedReaction(
    () => keyboardHeight.value,
    (h, prev) => {
      if (h > (prev ?? 0)) scrollTo(scrollRef, 0, 100000, false);
    }
  );

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<BibleChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatRequestId = useRef(0);
  const chatOnly = mode === 'chat';
  const sections = reading ? parseExplanationSections(reading) : null;

  // Read through refs so the reset effect and the async send see the latest
  // props without retriggering on every render's fresh identities.
  const initialChatRef = useRef(initialChat);
  initialChatRef.current = initialChat;
  const onChatUpdateRef = useRef(onChatUpdate);
  onChatUpdateRef.current = onChatUpdate;

  // A fresh open or a new explanation reseeds the chat (saved history, or
  // empty); bumping the request id also orphans any follow-up still in flight.
  useEffect(() => {
    chatRequestId.current += 1;
    const seed = initialChatRef.current ?? [];
    setChatOpen(seed.length > 0);
    setChatMessages(seed);
    setChatInput('');
    setChatLoading(false);
    setChatError(null);
  }, [visible, reference, reading]);

  // After a send, keep the newest message (and the input) in view as the
  // question, the typing dots and the reply grow the content — until the
  // reader scrolls on their own.
  const followChat = useRef(false);

  async function sendChatQuestion(text = chatInput) {
    const question = text.trim();
    if (!question || chatLoading) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const requestId = chatRequestId.current;
    const nextMessages: BibleChatMessage[] = [
      ...chatMessages,
      { role: 'user', content: question },
    ];

    setChatMessages(nextMessages);
    setChatInput('');
    setChatError(null);
    setChatLoading(true);
    followChat.current = true;

    try {
      const answer = await chatAboutBiblePassage({
        reference,
        passageText,
        translation,
        messages: nextMessages,
        readerName,
        source,
      });
      if (chatRequestId.current === requestId) {
        const finalMessages: BibleChatMessage[] = [...nextMessages, { role: 'assistant', content: answer }];
        setChatMessages(finalMessages);
        onChatUpdateRef.current?.(finalMessages);
      }
    } catch (e: unknown) {
      if (chatRequestId.current === requestId) {
        // Drop the unanswered question so it isn't resent (and re-rejected)
        // with every later message; hand it back to the input to retry.
        setChatMessages(chatMessages);
        setChatInput(question);
        setChatError(e instanceof Error ? e.message : 'Answer failed - please try again');
      }
    } finally {
      if (chatRequestId.current === requestId) setChatLoading(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}
      onDismiss={notificationPrime.onDismiss}
    >
      <View
        style={[
          styles.container,
          // Android ignores presentationStyle="pageSheet" — the modal renders
          // full-screen edge-to-edge, so clear the status bar/camera ourselves.
          Platform.OS === 'android' && { paddingTop: insets.top },
          { backgroundColor: colors.background },
        ]}
      >
        <View style={[styles.header, { borderBottomColor: colors.tabBarBorder }]}>
          {/* Save lives top-left, mirroring the close checkmark; the slot
              stays an empty spacer until there's an explanation to save. */}
          {reading && !chatOnly ? (
            <Pressable
              onPress={onToggleSave}
              hitSlop={10}
              accessibilityLabel={saved ? 'Remove explanation from Library' : 'Save explanation to Library'}
              style={({ pressed }) => [styles.headerBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.accent} />
            </Pressable>
          ) : (
            <View style={styles.headerBtn} />
          )}
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {chatOnly ? 'Chat' : 'Explanation'}
          </Text>
          <Pressable
            onPress={close}
            hitSlop={10}
            style={({ pressed }) => [styles.headerBtn, { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="checkmark" size={24} color={colors.accent} />
          </Pressable>
        </View>

        <Animated.View style={[styles.scrollFrame, keyboardPad]}>
        <Animated.ScrollView
          ref={scrollRef}
          // The send button lives in here: its first tap must send, not just
          // dismiss the keyboard (it also committed a stray autocorrect).
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (followChat.current) scrollRef.current?.scrollToEnd({ animated: true });
          }}
          onScrollBeginDrag={() => { followChat.current = false; }}
          contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 28 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
            <Text style={[styles.kicker, { color: colors.accent }]}>
              {kind === 'chapter' ? 'Chapter' : 'Verse'}
            </Text>
            <WrapText text={reference} style={[styles.reference, { color: colors.text }]} />
            <WrapText
              text={preview}
              style={[styles.preview, { color: colors.textSecondary }]}
              maxLines={kind === 'chapter' ? 1 : 5}
              ellipsis
            />
          </View>

          {loading ? (
            <View style={styles.state}>
              <SelahSpinner
                size={34}
                color={colors.accent}
                fill
                done={spinnerDone}
                onDone={onSpinnerDone}
              />
              <Text style={[styles.stateText, { color: colors.textSecondary }]}>Preparing explanation...</Text>
            </View>
          ) : error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
              <Ionicons name="alert-circle-outline" size={30} color={colors.textSecondary} />
              <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
              {onRetry && (
                <Pressable
                  onPress={onRetry}
                  style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}
                >
                  <Text style={[styles.retryLabel, { color: colors.accent }]}>Try again</Text>
                </Pressable>
              )}
            </View>
          ) : reading || chatOnly ? (
            <View style={styles.sections}>
              {chatOnly ? null : sections ? (
                sections.map(section => (
                  <View
                    key={section.label}
                    style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}
                  >
                    <Text style={[styles.sectionLabel, { color: colors.accent }]}>{section.label}</Text>
                    <WrapText text={section.text} style={[styles.sectionText, { color: colors.text }]} />
                  </View>
                ))
              ) : (
                <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                  {reading.split(/\n{2,}/).filter(Boolean).map((para, index) => (
                    <WrapText
                      key={index}
                      text={para.trim()}
                      style={[styles.sectionText, { color: colors.text }, index > 0 && styles.readingSpacer]}
                    />
                  ))}
                </View>
              )}
              {!chatOpen && !chatOnly && (
                <Pressable
                  onPress={() => setChatOpen(true)}
                  style={({ pressed }) => [
                    styles.askButton,
                    { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.accent} />
                  <Text style={[styles.askButtonText, { color: colors.accent }]}>Ask anything</Text>
                </Pressable>
              )}

              {(chatOpen || chatOnly) && (
                <View style={[styles.chatBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                  <Text style={[styles.chatTitle, { color: colors.text }]}>Ask anything</Text>

                  {chatMessages.length === 0 ? (
                    chatOnly ? (
                      <View style={styles.starters}>
                        <Text style={[styles.chatHint, { color: colors.textSecondary }]}>
                          Ask about what it means, the background, or how it fits your life.
                        </Text>
                        {CHAT_STARTERS.map(starter => (
                          <Pressable
                            key={starter}
                            onPress={() => sendChatQuestion(starter)}
                            disabled={chatLoading}
                            style={({ pressed }) => [
                              styles.starter,
                              { backgroundColor: colors.accentSubtle, opacity: chatLoading ? 0.4 : pressed ? 0.6 : 1 },
                            ]}
                          >
                            <Text style={[styles.starterText, { color: colors.accent }]}>{starter}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : (
                      <Text style={[styles.chatHint, { color: colors.textSecondary }]}>
                        Ask a follow-up about the passage, the context, or how it applies.
                      </Text>
                    )
                  ) : (
                    <View style={styles.chatMessages}>
                      {chatMessages.map((message, index) => {
                        const isUser = message.role === 'user';
                        return (
                          <View
                            key={`${message.role}-${index}`}
                            style={[
                              styles.chatBubble,
                              isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant,
                              {
                                backgroundColor: isUser ? colors.accent : colors.accentSubtle,
                                alignSelf: isUser ? 'flex-end' : 'flex-start',
                              },
                            ]}
                          >
                            <WrapText
                              text={message.content}
                              style={[styles.chatBubbleText, { color: isUser ? '#fff' : colors.text }]}
                            />
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {chatError && (
                    <Text style={[styles.chatError, { color: colors.accent }]}>{chatError}</Text>
                  )}

                  <View style={[styles.chatInputRow, { borderColor: colors.tabBarBorder }]}>
                    <TextInput
                      style={[styles.chatInput, { color: colors.text }]}
                      placeholder={chatOnly ? 'Ask a question...' : 'Ask a follow-up...'}
                      placeholderTextColor={colors.textSecondary}
                      selectionColor={colors.accent}
                      value={chatInput}
                      onChangeText={setChatInput}
                      maxLength={1200}
                      multiline
                    />
                    <Pressable
                      onPress={() => sendChatQuestion()}
                      disabled={!chatInput.trim() || chatLoading}
                      style={({ pressed }) => [
                        styles.chatSend,
                        {
                          backgroundColor: colors.accentSubtle,
                          opacity: !chatInput.trim() || chatLoading ? 0.4 : pressed ? 0.6 : 1,
                        },
                      ]}
                    >
                      {chatLoading ? (
                        <SelahSpinner size={20} color={colors.accent} />
                      ) : (
                        <Ionicons name="arrow-forward" size={19} color={colors.accent} />
                      )}
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          ) : null}
        </Animated.ScrollView>
        </Animated.View>
      </View>
      {/* Guest-limit upsell host for this sheet. The root-level instance can't
          present over an already-presented Modal on iOS (the attempt silently
          wedges), so while this sheet is up, THIS instance is the top of the
          accountUpsell stack and presents from the sheet's own controller. */}
      <AccountUpsellModal />
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollFrame: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 14,
  },
  hero: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  reference: {
    fontSize: 24,
    lineHeight: 30,
    textAlign: 'center',
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  preview: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: 'SourceSerif4_400Regular',
  },
  state: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    gap: 12,
  },
  stateText: {
    fontSize: 14,
    lineHeight: 20,
  },
  errorBox: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  sections: {
    gap: 12,
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sectionText: {
    fontSize: 17,
    lineHeight: 27,
    fontFamily: 'SourceSerif4_400Regular',
  },
  // Space between paragraphs of the warm reading inside its single card.
  readingSpacer: {
    marginTop: 12,
  },
  askButton: {
    marginTop: 6,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  askButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  chatBox: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  chatTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  chatHint: {
    fontSize: 14,
    lineHeight: 20,
  },
  chatMessages: {
    gap: 10,
  },
  starters: {
    gap: 8,
    alignItems: 'flex-start',
  },
  starter: {
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 9,
    maxWidth: '100%',
  },
  starterText: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
  },
  chatBubble: {
    maxWidth: '88%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  chatBubbleUser: {
    borderBottomRightRadius: 5,
  },
  chatBubbleAssistant: {
    borderBottomLeftRadius: 5,
  },
  chatBubbleText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  chatError: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  chatInputRow: {
    minHeight: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 14,
    paddingRight: 5,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    maxHeight: 96,
    fontSize: 15,
    lineHeight: 21,
    paddingTop: 7,
    paddingBottom: 7,
    fontFamily: 'SourceSerif4_400Regular',
  },
  chatSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
