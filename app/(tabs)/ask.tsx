import { useNotificationPrime } from '@/lib/notifications/NotificationPrimeProvider';
import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import {
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import Animated, { useAnimatedRef, useSharedValue } from 'react-native-reanimated';
import { usePinScrollToEnd, useScreenKeyboardLift } from '@/lib/keyboardPad';
import { useFocusEffect, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeInsets } from '@/lib/useSafeInsets';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import WrapText, { type WrapSegment } from '@/components/WrapText';
import SelahSpinner from '@/components/SelahSpinner';
import { NativeTabBar } from '@/modules/liquid-glass';
import { useTranslation } from '@/lib/useTranslation';
import { useLibrary } from '@/lib/useLibrary';
import { useLastRead } from '@/lib/useLastRead';
import { clearVerseTarget, setVerseTarget } from '@/lib/verseTarget';
import FeelingCard, { FEELING_CARD_COLORS } from '@/components/FeelingCard';
import type { FeelingPassage } from '@/lib/feelingVerses';
import { HOME_IS_PATH } from '@/constants/featureFlags';
import { askBibleFollowUp, askBibleQuestion, type AskAnswerResult, type AskPassage } from '@/lib/bibleAsk';
import { parseScriptureRefs, type ScriptureRef } from '@/lib/scriptureRefs';
import { useAskHistory, type AskFollowUp, type AskHistoryItem } from '@/lib/useAskHistory';
import type { BibleChatMessage } from '@/lib/bibleExplain';
import { useOnboardingProfile, type CurrentNeed } from '@/lib/useOnboardingProfile';
import { BIBLE_TRANSLATIONS, type Translation } from '@/constants/BibleBooks';
import { consumeAskTarget } from '@/lib/askTarget';
import type { SavedInsight } from '@/lib/useLibrary';
import { quoteVerse } from '@/lib/quoteVerse';
import StatusBarShield from '@/components/StatusBarShield';
import {
  PendingAnswerViewTracker,
  type PendingAnswerView,
} from '@/lib/pendingAnswerViews';

const DEFAULT_ASK_TRANSLATION = BIBLE_TRANSLATIONS[0];

const DEFAULT_SUGGESTIONS = [
  'What does the Bible say about anxiety?',
  'Where should I read about forgiveness?',
  'What is grace?',
  'How can I pray when I feel distant from God?',
];

// Tailored openers so a brand-new reader's blank Ask screen already speaks to
// why they came — keyed to the first need they picked in onboarding, with a
// general set as the fallback. Tapping one runs it exactly like a typed question.
const SUGGESTIONS_BY_NEED: Record<CurrentNeed, string[]> = {
  explanations: [
    'What does it mean that Jesus is the Word?',
    'Can you explain the parable of the prodigal son?',
    'What is Psalm 23 really about?',
    'What does grace mean in the Bible?',
  ],
  verses: [
    'What are some verses for when I feel anxious?',
    'Where does the Bible talk about hope?',
    'What does Scripture say about God’s love?',
    'What are good verses for hard times?',
  ],
  reading_path: [
    'Where should I start reading the Bible?',
    'What order should I read the Gospels in?',
    'What is a good chapter to read today?',
    'How do I build a daily reading habit?',
  ],
  reflection: [
    'What can I learn from the story of Job?',
    'What does it mean to be still before God?',
    'How do I apply the Sermon on the Mount?',
    'How can I reflect on Scripture more deeply?',
  ],
  prayer: [
    'How can I pray when I feel distant from God?',
    'What did Jesus teach about prayer?',
    'How do I pray when I don’t have words?',
    'What is the Lord’s Prayer about?',
  ],
  answers: [
    'What does the Bible say about doubt?',
    'Why does God allow suffering?',
    'How can I know God is real?',
    'What does the Bible say about fear?',
  ],
  other: DEFAULT_SUGGESTIONS,
};

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  const d = new Date(ts);
  if (diff < 7 * 86400000) return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function insightKey(question: string, answer: string) {
  return `${question.trim()}\n${answer.trim()}`;
}

type AnswerEntry = {
  id: string;
  question: string;
  answer: string;
  passages: AskPassage[];
};

function getAnswerEntries(item: AskHistoryItem): AnswerEntry[] {
  return [
    {
      id: item.id,
      question: item.question,
      answer: item.answer,
      passages: item.passages,
    },
    ...item.followUps.map(followUp => ({
      id: followUp.id,
      question: followUp.question,
      answer: followUp.answer,
      // Older follow-ups, saved before per-turn search, carry no passages.
      passages: followUp.passages ?? [],
    })),
  ];
}

export default function AskScreen() {
  const isCurrent = useLocalDataOwner();
  const triggerNotificationPrime = useNotificationPrime();
  const viewedAnswerForPrime = useRef(false);
  const leaveAnswer = useCallback(() => {
    if (!viewedAnswerForPrime.current || !isCurrent()) return;
    viewedAnswerForPrime.current = false;
    triggerNotificationPrime('ask_answer_left');
  }, [isCurrent, triggerNotificationPrime]);
  // A stable focus cleanup reads the viewed flag; answer updates themselves
  // must never look like leaving the screen.
  useFocusEffect(useCallback(() => () => leaveAnswer(), [leaveAnswer]));
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeInsets();
  const router = useRouter();
  const isFocused = useIsFocused();
  const [appIsActive, setAppIsActive] = useState(
    AppState.currentState === null || AppState.currentState === 'active',
  );
  const answerIsVisible = isFocused && appIsActive;
  const [translation, setTranslation] = useTranslation();
  const [, setLastRead] = useLastRead();
  const { insights, saveInsight, deleteInsight, updateInsightChat, refresh: refreshLibrary } = useLibrary();
  const { items, saveResult, addFollowUp, deleteItem, refresh: refreshHistory } = useAskHistory();
  const { profile } = useOnboardingProfile();
  // First name woven into answers so Ask speaks to the reader, not at them.
  const readerName = profile?.name?.trim().split(' ')[0]?.slice(0, 50) || null;

  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState<AskHistoryItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDone, setLoadingDone] = useState(false);
  // Holds a finished answer while the progress ring sweeps closed; applied in
  // onDone. Not yet in history: saving is deferred to onDone so the recent-
  // questions list doesn't visibly update behind the closing ring — the recent
  // row and the answer page must appear in the same frame.
  const pendingResultRef = useRef<AskAnswerResult | null>(null);
  // Bumped whenever an in-flight ask is abandoned (new ask, opening a recent
  // question) so the stale continuation doesn't resurrect the loader.
  const askSeqRef = useRef(0);
  // Same guard for follow-ups: bumped whenever the visible thread changes out
  // from under one in flight ("New", opening another thread) so the stale
  // continuation can't yank the reader back into the old thread or re-save a
  // thread they just deleted.
  const followUpSeqRef = useRef(0);
  useEffect(() => () => {
    askSeqRef.current += 1;
    followUpSeqRef.current += 1;
    pendingResultRef.current = null;
  }, []);

  const [pendingAnswerViews] = useState(() => new PendingAnswerViewTracker());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      setAppIsActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  function rememberGeneratedAnswer(item: AskHistoryItem) {
    pendingAnswerViews.remember({
      answerId: item.id,
      passageCount: item.passages.length,
      translation: item.translation,
    });
  }

  function cancelPendingAsk() {
    askSeqRef.current += 1;
    // An answer that already arrived still belongs in history — it just never
    // becomes the visible page, because the reader moved on mid-sweep.
    if (pendingResultRef.current) {
      const item = saveResult(pendingResultRef.current);
      rememberGeneratedAnswer(item);
    }
    pendingResultRef.current = null;
    setLoading(false);
    setLoadingDone(false);
  }
  const [loadingLabel, setLoadingLabel] = useState('Finding relevant passages...');
  const [error, setError] = useState<string | null>(null);
  const [followUpText, setFollowUpText] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [selectedAnswerId, setSelectedAnswerId] = useState<string | null>(null);
  const [expandedAnswerId, setExpandedAnswerId] = useState<string | null>(null);

  // After a follow-up, the new question becomes the active card lower in the
  // thread — bring it into view. We capture the thread's offset and the active
  // card's offset within it, then scroll so the new question sits near the top.
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const threadYRef = useRef(0);
  const pendingScrollRef = useRef(false);
  // Android keyboard lift (see lib/keyboardPad). Pin-to-end only while the
  // follow-up box — the last thing in the thread — is focused; the landing
  // input sits at the top, where pinning would scroll it away (and short
  // landing content keeps the lift at zero via its slack).
  const { liftStyle, keyboardHeight, onViewportLayout, onContentSizeChange } =
    useScreenKeyboardLift();
  const followUpFocused = useSharedValue(false);
  usePinScrollToEnd(keyboardHeight, scrollRef, followUpFocused);
  // A successful response is not necessarily viewed: the reader can leave while
  // it is loading. Layout makes the answer viewable; focus makes it viewed.
  const captureAnswerView = useCallback((view: PendingAnswerView) => {
    track('answer_viewed', {
      passage_count: view.passageCount,
      translation: view.translation,
    });
  }, []);
  const handleThreadLayout = useCallback((e: { nativeEvent: { layout: { y: number } } }) => {
    threadYRef.current = e.nativeEvent.layout.y;
  }, []);
  const handleActiveCardLayout = useCallback((e: { nativeEvent: { layout: { y: number } } }) => {
    if (!pendingScrollRef.current) return;
    pendingScrollRef.current = false;
    const y = Math.max(0, threadYRef.current + e.nativeEvent.layout.y - 12);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: true }));
  }, [scrollRef]);
  const handleAnswerCardLayout = useCallback((
    answerId: string,
    e: { nativeEvent: { layout: { y: number } } },
  ) => {
    handleActiveCardLayout(e);
    if (answerIsVisible) viewedAnswerForPrime.current = true;
    const view = pendingAnswerViews.markLaidOut(answerId, answerIsVisible);
    if (view) captureAnswerView(view);
  }, [answerIsVisible, captureAnswerView, handleActiveCardLayout, pendingAnswerViews]);

  useEffect(() => {
    if (!answerIsVisible || !expandedAnswerId) return;
    // Let other focus effects (such as a Library insight handoff) settle first,
    // so an answer being replaced during navigation is never counted as seen.
    const frame = requestAnimationFrame(() => {
      viewedAnswerForPrime.current = true;
      const view = pendingAnswerViews.consumeLaidOut(expandedAnswerId);
      if (view) captureAnswerView(view);
    });
    return () => cancelAnimationFrame(frame);
  }, [answerIsVisible, captureAnswerView, expandedAnswerId, pendingAnswerViews]);

  useEffect(() => {
    if (!BIBLE_TRANSLATIONS.some(t => t.value === translation)) {
      setTranslation(DEFAULT_ASK_TRANSLATION.value);
    }
  }, [translation, setTranslation]);

  // A top-level tab always shows the tab bar when focused. Full-screen routes
  // (journeys, sign-in) hide the native bar and rely on the screen you return to
  // to restore it — without this, returning to Ask could leave the bar stuck
  // hidden. This tab never hides it itself, so showing on focus is always safe.
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    refreshHistory();
    refreshLibrary();
    // A Library insight handed off for viewing (see lib/askTarget).
    const target = consumeAskTarget();
    if (target) openSavedInsightRef.current(target);
  }, [refreshHistory, refreshLibrary]));

  const savedInsightByKey = useMemo(() => {
    return new Map(insights.map(item => [insightKey(item.question, item.answer), item]));
  }, [insights]);

  // A new reader has no recent questions to fill the landing — offer prompts
  // instead, tailored to the need they picked in onboarding.
  const suggestions = useMemo(
    () => SUGGESTIONS_BY_NEED[profile?.needs?.[0] ?? 'other'] ?? DEFAULT_SUGGESTIONS,
    [profile],
  );

  function openFeelingPassage(passage: FeelingPassage) {
    setVerseTarget(passage.verse, passage.verseEnd);
    setLastRead({ bookId: passage.bookId, chapter: passage.chapter });
    router.navigate('/(tabs)/bible');
  }

  function openPassage(passage: AskPassage) {
    // Book/chapter only — verse-level detail stays out of analytics.
    track('passage_opened_from_ask', {
      book_name: passage.bookName,
      chapter: passage.chapter,
    });
    setVerseTarget(passage.verse);
    setLastRead({ bookId: passage.bookId, chapter: passage.chapter });
    router.navigate('/(tabs)/bible');
  }

  // Tapping a reference woven into an answer ("1 Corinthians 2:1") opens it in
  // the reader, just like the passage cards below the answer. Chapter-only
  // references ("Psalm 23") open the chapter with no verse highlight.
  function openScriptureRef(ref: ScriptureRef) {
    Haptics.selectionAsync();
    if (ref.verse !== undefined) setVerseTarget(ref.verse, ref.verseEnd);
    else clearVerseTarget();
    setLastRead({ bookId: ref.bookId, chapter: ref.chapter });
    router.navigate('/(tabs)/bible');
  }

  // The whole thread as chat messages — the root Q/A stays in question/answer
  // (same convention as Explain: `chat` holds the exchanges that followed).
  function followUpsToChat(followUps: AskFollowUp[]): BibleChatMessage[] {
    return followUps.flatMap(f => [
      { role: 'user' as const, content: f.question },
      { role: 'assistant' as const, content: f.answer, passages: f.passages },
    ]);
  }

  function toggleInsight(item: AskHistoryItem) {
    const existing = savedInsightByKey.get(insightKey(item.question, item.answer));
    if (existing) {
      Haptics.selectionAsync();
      deleteInsight(existing.id);
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    track('insight_saved', { passage_count: item.passages.length, translation });
    // Save the FULL conversation, not just one answer: follow-ups ride along in
    // `chat` so the insight reopens as the whole thread even after the recent-
    // questions entry is pruned.
    const chat = followUpsToChat(item.followUps);
    saveInsight({
      question: item.question,
      answer: item.answer,
      passages: item.passages,
      // Stamp the translation the answer was generated under, not whatever the
      // preference is now — `item` may be an older history item.
      translation: item.translation,
      chat: chat.length > 0 ? chat : undefined,
    });
  }

  async function submitQuestion(text = query) {
    const question = text.trim();
    if (!question || loading) return;

    track('question_asked', { query_length: question.length, translation });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Keyboard.dismiss();
    const seq = (askSeqRef.current += 1);
    setQuery(question);
    setError(null);
    setLoading(true);
    setLoadingDone(false);
    setLoadingLabel('Finding relevant passages...');
    setFollowUpText('');
    setFollowUpError(null);

    try {
      setLoadingLabel('Reviewing the references...');
      const result = await askBibleQuestion(question, translation, readerName);
      if (!isCurrent()) return;
      track('question_answered', {
        passage_count: result.passages.length,
        translation: result.translation,
      });
      if (seq !== askSeqRef.current) {
        // Abandoned mid-flight — keep the fetched answer in history anyway.
        const item = saveResult(result);
        rememberGeneratedAnswer(item);
        return;
      }
      setQuery('');
      // The result stays hidden while the ring sweeps shut; onDone saves and applies it.
      pendingResultRef.current = result;
      setLoadingDone(true);
    } catch (e: unknown) {
      if (seq !== askSeqRef.current) return;
      setError(e instanceof Error ? e.message : 'Ask failed - please try again');
      setLoading(false);
    }
  }

  async function submitFollowUp() {
    if (!current || followUpLoading) return;
    const question = followUpText.trim();
    if (!question) return;
    const answerEntries = getAnswerEntries(current);
    const activeAnswer = answerEntries.find(entry => entry.id === selectedAnswerId) ?? answerEntries[answerEntries.length - 1];
    if (!activeAnswer) return;

    track('follow_up_asked', { thread_length: answerEntries.length, query_length: question.length });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Keyboard.dismiss();
    const seq = (followUpSeqRef.current += 1);
    setFollowUpLoading(true);
    setFollowUpError(null);

    try {
      // Every verse already in the thread, so the follow-up search only folds in
      // what's new and the answer stays grounded in the whole conversation.
      const threadPassages = [
        ...current.passages,
        ...current.followUps.flatMap(f => f.passages ?? []),
      ];
      const { answer, passages: newPassages } = await askBibleFollowUp({
        originalQuestion: current.question,
        previousAnswer: activeAnswer.answer,
        passages: threadPassages,
        followUpQuestion: question,
        translation: current.translation,
        readerName,
      });
      if (!isCurrent()) return;
      if (seq !== followUpSeqRef.current) {
        // Reader left this thread mid-flight. Keep the answer if the thread
        // still exists (addFollowUp no-ops on a deleted id), but never re-save
        // the thread or touch the screen state they've moved past.
        addFollowUp(current.id, question, answer, newPassages);
        return;
      }
      // A thread reopened from a saved insight may no longer exist in recent
      // history (pruned or deleted) — re-enter it so the follow-up persists.
      let threadId = current.id;
      if (!items.some(i => i.id === current.id)) {
        threadId = saveResult({
          question: current.question,
          answer: current.answer,
          passages: current.passages,
          translation: current.translation,
          followUps: current.followUps,
        }).id;
      }
      const followUp = addFollowUp(threadId, question, answer, newPassages);
      // A thread already saved to the Library keeps its conversation current —
      // same live-sync the Explain sheet does via onChatUpdate.
      const savedThread = savedInsightByKey.get(insightKey(current.question, current.answer));
      if (savedThread) {
        updateInsightChat(savedThread.id, followUpsToChat([...current.followUps, followUp]));
      }
      setCurrent({ ...current, id: threadId, followUps: [...current.followUps, followUp] });
      setSelectedAnswerId(followUp.id);
      setExpandedAnswerId(followUp.id);
      setFollowUpText('');
      pendingScrollRef.current = true;
    } catch (e: unknown) {
      if (seq === followUpSeqRef.current) {
        setFollowUpError(e instanceof Error ? e.message : 'Follow-up failed - please try again');
      }
    } finally {
      // Abandoned continuations leave loading state alone — whoever reset the
      // thread (startNewQuestion / openSavedInsight) already owns it.
      if (seq === followUpSeqRef.current) setFollowUpLoading(false);
    }
  }

  function startNewQuestion() {
    leaveAnswer();
    cancelPendingAsk();
    followUpSeqRef.current += 1;
    setCurrent(null);
    setQuery('');
    setError(null);
    setFollowUpText('');
    setFollowUpError(null);
    setFollowUpLoading(false);
    setSelectedAnswerId(null);
    setExpandedAnswerId(null);
  }

  // A saved insight tapped in the Library reopens here as its answered
  // question. When its thread still exists in recent history, open that one
  // (follow-ups intact); otherwise present the insight as a standalone thread.
  function openSavedInsight(insight: SavedInsight) {
    cancelPendingAsk();
    followUpSeqRef.current += 1;
    setFollowUpLoading(false);
    const existing = items.find(i => i.question === insight.question && i.answer === insight.answer);
    // Restore the saved transcript, including per-turn passages in newer saves.
    // Prefer it over a shorter history copy left by an older app version.
    const savedFollowUps: AskFollowUp[] = [];
    const chat = insight.chat ?? [];
    for (let i = 0; i + 1 < chat.length; i += 2) {
      if (chat[i].role !== 'user' || chat[i + 1].role !== 'assistant') break;
      savedFollowUps.push({
        id: `${insight.id}-chat-${i}`,
        question: chat[i].content,
        answer: chat[i + 1].content,
        passages: chat[i + 1].passages ?? [],
        createdAt: insight.savedAt,
      });
    }
    const item: AskHistoryItem = existing && existing.followUps.length >= savedFollowUps.length ? existing : {
      id: insight.id,
      question: insight.question,
      answer: insight.answer,
      passages: insight.passages,
      translation: insight.translation as Translation,
      createdAt: insight.savedAt,
      followUps: savedFollowUps,
    };
    setCurrent(item);
    setQuery('');
    setError(null);
    setFollowUpText('');
    setFollowUpError(null);
    setSelectedAnswerId(item.id);
    setExpandedAnswerId(item.id);
  }
  // The focus effect below consumes the target through this ref so it always
  // calls the latest closure without widening the effect's deps.
  const openSavedInsightRef = useRef(openSavedInsight);
  openSavedInsightRef.current = openSavedInsight;

  function confirmDeleteRecent(item: AskHistoryItem) {
    // Long-press summons this — a firmer impact confirms the deliberate gesture landed.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // History and the Library are independent — when any answer in this thread
    // is saved as an insight, say so, so deleting here doesn't feel risky.
    const hasSavedInsight = getAnswerEntries(item).some(
      entry => savedInsightByKey.has(insightKey(entry.question, entry.answer)),
    );
    Alert.alert(
      'Delete question?',
      hasSavedInsight
        ? 'This will remove it from recent questions. Your saved insight in the Library is kept.'
        : 'This will remove it from recent questions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteItem(item.id);
            if (current?.id === item.id) startNewQuestion();
          },
        },
      ],
    );
  }

  function renderPassageCard(passage: AskPassage) {
    return (
      <Pressable
        key={`${passage.bookId}-${passage.chapter}-${passage.verse}`}
        onPress={() => openPassage(passage)}
        style={({ pressed }) => [
          styles.passageCard,
          { backgroundColor: colors.surface, borderColor: colors.tabBarBorder, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <View style={styles.passageHeader}>
          <Text style={[styles.passageRef, { color: colors.accent }]}>
            {passage.bookName} {passage.chapter}:{passage.verse}
          </Text>
          <View style={styles.readBtn}>
            <Ionicons name="book-outline" size={13} color={colors.accent} />
            <Text style={[styles.readBtnText, { color: colors.accent }]}>Read</Text>
          </View>
        </View>
        <WrapText text={quoteVerse(passage.text)} style={[styles.passageText, { color: colors.text }]} />
      </Pressable>
    );
  }

  // A thread of questions: every entry except the active one collapses to a
  // quiet single-line row pinned above. The active question opens into the full
  // card — question, answer, then the passages it leaned on.
  function renderAnswerEntry(entry: AnswerEntry) {
    const expanded = expandedAnswerId === entry.id;
    const groundedPassages = current
      ? [
          ...current.passages,
          ...current.followUps.flatMap(followUp => followUp.passages ?? []),
        ]
      : entry.passages;

    if (!expanded) {
      return (
        <Pressable
          key={entry.id}
          onPress={() => {
            Haptics.selectionAsync();
            setSelectedAnswerId(entry.id);
            setExpandedAnswerId(entry.id);
          }}
          style={({ pressed }) => [
            styles.minimizedRow,
            { backgroundColor: colors.surface, borderColor: colors.tabBarBorder, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <View style={[styles.minimizedDot, { backgroundColor: colors.accent }]} />
          <WrapText text={entry.question} style={[styles.minimizedQuestion, { color: colors.textSecondary }]} />
          <Ionicons name="chevron-down" size={15} color={colors.textSecondary} style={styles.minimizedChevron} />
        </Pressable>
      );
    }

    return (
      <View
        key={entry.id}
        onLayout={(e) => handleAnswerCardLayout(entry.id, e)}
        style={styles.activeBlock}
      >
        <View style={[styles.answerCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
          <WrapText text={entry.question} style={[styles.cardQuestion, { color: colors.text }]} />
          <View style={[styles.cardDivider, { backgroundColor: colors.tabBarBorder }]} />
          <WrapText
            style={[styles.answerText, { color: colors.text }]}
            segments={parseScriptureRefs(entry.answer, groundedPassages).map((seg): WrapSegment =>
              seg.type === 'ref'
                ? {
                    text: seg.text,
                    style: [styles.answerRef, { color: colors.accent }],
                    onPress: () => openScriptureRef(seg.ref),
                  }
                : { text: seg.text },
            )}
          />
        </View>

        {entry.passages.length > 0 && (
          <View style={styles.passagesBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Open in the Bible</Text>
            <View style={styles.passageCardList}>
              {entry.passages.map(renderPassageCard)}
            </View>
          </View>
        )}
      </View>
    );
  }

  const result = current;
  const answerEntries = result ? getAnswerEntries(result) : [];
  const activeAnswer = answerEntries.find(entry => entry.id === selectedAnswerId) ?? answerEntries[answerEntries.length - 1] ?? null;
  // Saved-ness is per THREAD (keyed on the root Q/A): the bookmark covers the
  // whole conversation, whichever answer is active.
  const mainSaved = result ? savedInsightByKey.has(insightKey(result.question, result.answer)) : false;
  const translationMeta = BIBLE_TRANSLATIONS.find(t => t.value === translation) ?? DEFAULT_ASK_TRANSLATION;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.container, styles.keyboardClip]}>
      <Animated.View style={[styles.container, liftStyle]}>
      <Animated.ScrollView
        ref={scrollRef}
        onLayout={onViewportLayout}
        onContentSizeChange={onContentSizeChange}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 108 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!result ? (
          <>
            <View style={[styles.titleRow, styles.askLandingHeader]}>
              <View style={styles.askLandingTitleWrap}>
                <Text style={[styles.title, styles.askLandingTitle, { color: colors.text }]}>Ask Selah</Text>
                <Text style={[styles.titleMeta, styles.askLandingMeta, { color: colors.textSecondary }]}>
                  Scripture search · {translationMeta.label}
                </Text>
              </View>
            </View>

            <View style={[styles.askBox, styles.askLandingBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
              <TextInput
                style={[styles.askInput, { color: colors.text }]}
                placeholder="Ask anything…"
                placeholderTextColor={colors.textSecondary}
                selectionColor={colors.accent}
                value={query}
                onChangeText={setQuery}
                maxLength={500}
                onSubmitEditing={() => submitQuestion()}
                returnKeyType="search"
                multiline
                submitBehavior="blurAndSubmit"
              />
              <Pressable
                onPress={() => submitQuestion()}
                disabled={!query.trim() || loading}
                style={({ pressed }) => [
                  styles.askSubmit,
                  {
                    backgroundColor: colors.accentSubtle,
                    opacity: !query.trim() || loading ? 0.4 : pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Ionicons name="arrow-forward" size={19} color={colors.accent} />
              </Pressable>
            </View>

            {error && (
              <View style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                <WrapText text={error} style={[styles.noticeText, { color: colors.text }]} />
              </View>
            )}

            {loading && (
              <View style={styles.stateBox}>
                <SelahSpinner
                  size={34}
                  color={colors.accent}
                  trackColor={colors.accentSubtle}
                  fill
                  done={loadingDone}
                  onDone={() => {
                    const result = pendingResultRef.current;
                    pendingResultRef.current = null;
                    if (result) {
                      // Save and show in one commit: the recent-questions row
                      // must never render while the landing is still on screen.
                      const item = saveResult(result);
                      rememberGeneratedAnswer(item);
                      setCurrent(item);
                      setSelectedAnswerId(null);
                      setExpandedAnswerId(item.id);
                    }
                    setLoading(false);
                    setLoadingDone(false);
                  }}
                />
                <Text style={[styles.stateText, { color: colors.textSecondary }]}>{loadingLabel}</Text>
              </View>
            )}

            {!loading && items.length === 0 && (
              <View style={styles.suggestBlock}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Try asking</Text>
                {suggestions.map(suggestion => (
                  <Pressable
                    key={suggestion}
                    onPress={() => submitQuestion(suggestion)}
                    style={({ pressed }) => [
                      styles.suggestRow,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.tabBarBorder,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.suggestRule, { backgroundColor: colors.accent }]} />
                    <WrapText text={suggestion} style={[styles.suggestText, { color: colors.text }]} maxLines={2} />
                    <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
                  </Pressable>
                ))}
              </View>
            )}

            {!loading && items.length > 0 && (
              <View style={styles.suggestChips}>
                {suggestions.map(suggestion => (
                  <Pressable
                    key={suggestion}
                    onPress={() => submitQuestion(suggestion)}
                    style={({ pressed }) => [
                      styles.suggestChip,
                      { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.suggestChipText, { color: colors.text }]} numberOfLines={1}>
                      {suggestion}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {/* How are you today? — a feeling, one fitting verse, and the way
                into it. Lived on Home before Home became the reading path. */}
            {!loading && HOME_IS_PATH && (
              <View style={styles.feelingBlock}>
                <FeelingCard colors={FEELING_CARD_COLORS[scheme]} onReadInFull={openFeelingPassage} />
              </View>
            )}

            {items.length > 0 && (
              <View style={styles.recentBlock}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Recent questions</Text>
                {items.map(item => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      cancelPendingAsk();
                      followUpSeqRef.current += 1;
                      setFollowUpLoading(false);
                      setCurrent(item);
                      setError(null);
                      setFollowUpText('');
                      setFollowUpError(null);
                      setSelectedAnswerId(item.id);
                      setExpandedAnswerId(item.id);
                    }}
                    onLongPress={() => confirmDeleteRecent(item)}
                    delayLongPress={350}
                    style={({ pressed }) => [
                      styles.recentRow,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.tabBarBorder,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <View style={styles.recentBody}>
                      <WrapText text={item.question} style={[styles.recentQuestion, { color: colors.text }]} maxLines={2} />
                      <Text style={[styles.recentMeta, { color: colors.textSecondary }]}>
                        {formatRelativeTime(item.createdAt)} · {item.passages.length} passages
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
                  </Pressable>
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            <View style={styles.resultTopBar}>
              <Text style={[styles.title, { color: colors.text }]}>Ask Selah</Text>
              <View style={styles.resultTopActions}>
                <Pressable
                  onPress={() => result && toggleInsight(result)}
                  accessibilityLabel={mainSaved ? 'Unsave insight' : 'Save insight'}
                  style={({ pressed }) => [
                    styles.headerActionPill,
                    { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <Ionicons name={mainSaved ? 'bookmark' : 'bookmark-outline'} size={14} color={colors.accent} />
                  <Text style={[styles.headerActionText, { color: colors.accent }]}>
                    {mainSaved ? 'Saved' : 'Save Insight'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={startNewQuestion}
                  style={({ pressed }) => [
                    styles.headerActionPill,
                    { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Ionicons name="add" size={14} color={colors.accent} />
                  <Text style={[styles.headerActionText, { color: colors.accent }]}>New</Text>
                </Pressable>
              </View>
            </View>

            {activeAnswer && (
              <View style={styles.answerThread} onLayout={handleThreadLayout}>
                {answerEntries.map(renderAnswerEntry)}
              </View>
            )}

            <View style={[styles.askBox, styles.followUpSearchBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
              <TextInput
                style={[styles.askInput, styles.followUpAskInput, { color: colors.text }]}
                placeholder="Say more…"
                placeholderTextColor={colors.textSecondary}
                selectionColor={colors.accent}
                value={followUpText}
                onChangeText={setFollowUpText}
                maxLength={500}
                onFocus={() => { followUpFocused.value = true; }}
                onBlur={() => { followUpFocused.value = false; }}
                onSubmitEditing={() => submitFollowUp()}
                returnKeyType="search"
                multiline
                submitBehavior="blurAndSubmit"
              />
              <Pressable
                onPress={() => submitFollowUp()}
                disabled={!followUpText.trim() || followUpLoading}
                style={({ pressed }) => [
                  styles.askSubmit,
                  {
                    backgroundColor: colors.accentSubtle,
                    opacity: !followUpText.trim() || followUpLoading ? 0.4 : pressed ? 0.6 : 1,
                  },
                ]}
              >
                {followUpLoading ? (
                  <SelahSpinner size={18} strokeWidth={2} color={colors.accent} trackColor={colors.tabBarBorder} />
                ) : (
                  <Ionicons name="arrow-forward" size={19} color={colors.accent} />
                )}
              </Pressable>
            </View>

            {followUpError && (
              <Text style={[styles.followUpError, { color: colors.accent }]}>{followUpError}</Text>
            )}
          </>
        )}
      </Animated.ScrollView>
      </Animated.View>
      </View>
      <StatusBarShield background={<View style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.background }]} />} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  keyboardClip: { overflow: 'hidden' },
  content: {
    paddingHorizontal: 18,
    gap: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  askLandingHeader: {
    justifyContent: 'center',
    marginTop: 46,
    marginBottom: 4,
  },
  askLandingTitleWrap: {
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  askLandingTitle: {
    fontSize: 30,
    lineHeight: 36,
  },
  titleMeta: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  askLandingMeta: {
    marginTop: 4,
    textAlign: 'center',
  },
  resultTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  resultTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  headerActionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  answerThread: {
    gap: 10,
  },
  // Earlier questions in the thread collapse to a quiet, tappable line and stay
  // pinned above the active one — the redundant second copy of the question is
  // gone; the active card below is the only place the question reads in full.
  minimizedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  minimizedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  minimizedQuestion: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
    fontFamily: 'SourceSerif4_400Regular',
  },
  minimizedChevron: {
    marginTop: 2,
  },
  // The active question reads as the page heading, sitting on the cream
  // background. The answer is the single elevated focal card beneath it, and the
  // passages fan out as their own lighter cards — depth instead of one slab.
  activeBlock: {
    gap: 16,
  },
  answerCard: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.07,
    shadowRadius: 26,
    elevation: 3,
  },
  cardQuestion: {
    fontSize: 20,
    lineHeight: 27,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 2,
    marginBottom: 2,
  },
  passagesBlock: {
    gap: 10,
    marginTop: 2,
  },
  passageCardList: {
    gap: 10,
  },
  passageCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 1,
  },
  askBox: {
    minHeight: 64,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 22,
    elevation: 2,
  },
  askLandingBox: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  followUpSearchBox: {
    minHeight: 58,
  },
  // Multiline composer: grows with the question up to ~4 lines, then scrolls
  // inside. Vertical padding (not minHeight alone) keeps a single line
  // optically centered — iOS top-aligns multiline text within extra height.
  askInput: {
    flex: 1,
    minHeight: 41,
    maxHeight: 104,
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'SourceSerif4_400Regular',
    paddingVertical: 10,
  },
  followUpAskInput: {
    fontSize: 15,
  },
  askSubmit: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestBlock: {
    gap: 9,
    paddingTop: 4,
  },
  suggestRow: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  suggestRule: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 2,
  },
  suggestText: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  feelingBlock: { marginTop: 22 },
  suggestChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: 560,
    gap: 8,
  },
  suggestChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  suggestChipText: {
    fontSize: 13,
    fontFamily: 'SourceSerif4_400Regular',
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 42,
    gap: 12,
  },
  stateText: {
    fontSize: 14,
  },
  // A calm, contained notice tucked directly under the search box — same card
  // language as the box and recent rows, so guard redirects / off-topic / failed
  // asks land at the point of input without shouting.
  notice: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 10,
  },
  noticeText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  answerText: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
  },
  answerRef: {
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  passageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  passageRef: {
    fontSize: 13,
    fontWeight: '800',
  },
  readBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  readBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  passageText: {
    fontSize: 15.5,
    lineHeight: 23,
    fontFamily: 'SourceSerif4_400Regular',
  },
  followUpError: {
    fontSize: 13,
    lineHeight: 18,
  },
  recentBlock: {
    gap: 8,
    paddingTop: 4,
  },
  recentRow: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recentBody: {
    flex: 1,
    gap: 3,
  },
  recentQuestion: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'SourceSerif4_400Regular',
  },
  recentMeta: {
    fontSize: 12,
  },
});
