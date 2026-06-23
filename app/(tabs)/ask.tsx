import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { NativeTabBar } from '@/modules/liquid-glass';
import { useTranslation } from '@/lib/useTranslation';
import { useLibrary } from '@/lib/useLibrary';
import { useLastRead } from '@/lib/useLastRead';
import { setVerseTarget } from '@/lib/verseTarget';
import { askBibleFollowUp, askBibleQuestion, type AskPassage } from '@/lib/bibleAsk';
import { useAskHistory, type AskHistoryItem } from '@/lib/useAskHistory';
import { useOnboardingProfile, type CurrentNeed } from '@/lib/useOnboardingProfile';
import { APP_TRANSLATIONS } from '@/constants/BibleBooks';

const DEFAULT_ASK_TRANSLATION = APP_TRANSLATIONS[0];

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
};

function getAnswerEntries(item: AskHistoryItem): AnswerEntry[] {
  return [
    {
      id: item.id,
      question: item.question,
      answer: item.answer,
    },
    ...item.followUps.map(followUp => ({
      id: followUp.id,
      question: followUp.question,
      answer: followUp.answer,
    })),
  ];
}

export default function AskScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [translation, setTranslation] = useTranslation();
  const [, setLastRead] = useLastRead();
  const { insights, saveInsight, deleteInsight, refresh: refreshLibrary } = useLibrary();
  const { items, saveResult, addFollowUp, deleteItem, refresh: refreshHistory } = useAskHistory();
  const { profile } = useOnboardingProfile();
  // First name woven into answers so Ask speaks to the reader, not at them.
  const readerName = profile?.name?.trim().split(' ')[0] || null;

  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState<AskHistoryItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Finding relevant passages...');
  const [error, setError] = useState<string | null>(null);
  const [followUpText, setFollowUpText] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [selectedAnswerId, setSelectedAnswerId] = useState<string | null>(null);
  const [expandedAnswerId, setExpandedAnswerId] = useState<string | null>(null);

  useEffect(() => {
    if (!APP_TRANSLATIONS.some(t => t.value === translation)) {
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

  function openPassage(passage: AskPassage) {
    setVerseTarget(passage.verse);
    setLastRead({ bookId: passage.bookId, chapter: passage.chapter });
    router.navigate('/(tabs)/bible');
  }

  function toggleInsight(question: string, answer: string, passages: AskPassage[]) {
    const existing = savedInsightByKey.get(insightKey(question, answer));
    if (existing) {
      Haptics.selectionAsync();
      deleteInsight(existing.id);
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    saveInsight({
      question,
      answer,
      passages,
      // Stamp the translation the answer was generated under, not whatever the
      // preference is now — `current` may be an older history item.
      translation: current?.translation ?? translation,
    });
  }

  async function submitQuestion(text = query) {
    const question = text.trim();
    if (!question || loading) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Keyboard.dismiss();
    setQuery(question);
    setError(null);
    setLoading(true);
    setLoadingLabel('Finding relevant passages...');
    setFollowUpText('');
    setFollowUpError(null);

    try {
      setLoadingLabel('Reviewing the references...');
      const result = await askBibleQuestion(question, translation, profile?.experience, readerName);
      const item = saveResult(result);
      setCurrent(item);
      setSelectedAnswerId(null);
      setExpandedAnswerId(item.id);
      setQuery('');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ask failed - please try again');
    } finally {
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

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Keyboard.dismiss();
    setFollowUpLoading(true);
    setFollowUpError(null);

    try {
      const answer = await askBibleFollowUp({
        originalQuestion: current.question,
        previousAnswer: activeAnswer.answer,
        passages: current.passages,
        followUpQuestion: question,
        translation: current.translation,
        experience: profile?.experience,
        readerName,
      });
      const followUp = addFollowUp(current.id, question, answer);
      setCurrent({ ...current, followUps: [...current.followUps, followUp] });
      setSelectedAnswerId(followUp.id);
      setExpandedAnswerId(followUp.id);
      setFollowUpText('');
    } catch (e: unknown) {
      setFollowUpError(e instanceof Error ? e.message : 'Follow-up failed - please try again');
    } finally {
      setFollowUpLoading(false);
    }
  }

  function startNewQuestion() {
    setCurrent(null);
    setQuery('');
    setError(null);
    setFollowUpText('');
    setFollowUpError(null);
    setFollowUpLoading(false);
    setSelectedAnswerId(null);
    setExpandedAnswerId(null);
  }

  function confirmDeleteRecent(item: AskHistoryItem) {
    // Long-press summons this — a firmer impact confirms the deliberate gesture landed.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Delete question?',
      'This will remove it from recent questions.',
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

  function renderInlinePassage(passage: AskPassage) {
    return (
      <Pressable
        key={`${passage.bookId}-${passage.chapter}-${passage.verse}`}
        onPress={() => openPassage(passage)}
        style={({ pressed }) => [
          styles.inlinePassage,
          { borderTopColor: colors.tabBarBorder, opacity: pressed ? 0.72 : 1 },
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
        <Text style={[styles.passageText, styles.inlinePassageText, { color: colors.text }]}>
          {'"'}{passage.text}{'"'}
        </Text>
        <Text style={[styles.passageNote, { color: colors.textSecondary }]}>
          {passage.relevanceNote}
        </Text>
      </Pressable>
    );
  }

  function renderAnswerEntry(entry: AnswerEntry) {
    const selected = activeAnswer?.id === entry.id;
    const expanded = expandedAnswerId === entry.id;
    return (
      <View key={entry.id} style={[styles.answerEntryCard, selected && styles.answerEntryCardSelected, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
        <Pressable
          onPress={() => {
            setSelectedAnswerId(entry.id);
            setExpandedAnswerId(expanded ? null : entry.id);
          }}
          style={({ pressed }) => [styles.answerEntryHeader, { opacity: pressed ? 0.68 : 1 }]}
        >
          <View style={styles.answerEntryTitleWrap}>
            <Text style={[styles.answerEntryQuestion, { color: colors.text }]} numberOfLines={expanded ? undefined : 1}>
              {entry.question}
            </Text>
          </View>
          <Ionicons name={expanded ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.textSecondary} />
        </Pressable>

        {expanded && result && (
          <View style={styles.answerEntryBody}>
            <View style={styles.answerEntryAnswer}>
              <Text style={[styles.resultKicker, { color: colors.accent }]}>Answer</Text>
              <Text style={[styles.answerText, { color: colors.text }]}>{entry.answer}</Text>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Passages</Text>
              <View style={styles.inlinePassageList}>
                {result.passages.map(renderInlinePassage)}
              </View>
            </View>
          </View>
        )}
      </View>
    );
  }

  const result = current;
  const answerEntries = result ? getAnswerEntries(result) : [];
  const activeAnswer = answerEntries.find(entry => entry.id === selectedAnswerId) ?? answerEntries[answerEntries.length - 1] ?? null;
  const mainSaved = activeAnswer ? savedInsightByKey.has(insightKey(activeAnswer.question, activeAnswer.answer)) : false;
  const inputValue = result ? followUpText : query;
  const inputLoading = result ? followUpLoading : loading;
  const inputPlaceholder = result ? 'Ask a follow-up...' : 'Search Scripture...';
  const inputDisabled = !inputValue.trim() || inputLoading;
  const translationMeta = APP_TRANSLATIONS.find(t => t.value === translation) ?? DEFAULT_ASK_TRANSLATION;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 108 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.titleRow, !result && styles.askLandingHeader]}>
          <View style={!result && styles.askLandingTitleWrap}>
            <Text style={[styles.title, !result && styles.askLandingTitle, { color: colors.text }]}>Ask Selah</Text>
            {!result && (
              <Text style={[styles.titleMeta, styles.askLandingMeta, { color: colors.textSecondary }]}>
                Scripture search · {translationMeta.label}
              </Text>
            )}
          </View>
          {result ? (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => activeAnswer && toggleInsight(activeAnswer.question, activeAnswer.answer, result.passages)}
                accessibilityLabel={mainSaved ? 'Unsave insight' : 'Save insight'}
                style={({ pressed }) => [
                  styles.headerActionPill,
                  {
                    backgroundColor: colors.accentSubtle,
                    opacity: pressed ? 0.65 : 1,
                  },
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
          ) : null}
        </View>

        {result && activeAnswer && (
          <View style={[styles.topicBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
            <View style={styles.topicHeader}>
              <Text style={[styles.topicLabel, { color: colors.accent }]}>Question</Text>
            </View>
            <Text style={[styles.topicQuestion, { color: colors.text }]}>{activeAnswer.question}</Text>
          </View>
        )}

        <View style={[styles.askBox, !result && styles.askLandingBox, result && styles.followUpSearchBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
          <TextInput
            style={[styles.askInput, result && styles.followUpAskInput, { color: colors.text }]}
            placeholder={inputPlaceholder}
            placeholderTextColor={colors.textSecondary}
            value={inputValue}
            onChangeText={result ? setFollowUpText : setQuery}
            onSubmitEditing={() => result ? submitFollowUp() : submitQuestion()}
            returnKeyType="search"
          />
          <Pressable
            onPress={() => result ? submitFollowUp() : submitQuestion()}
            disabled={inputDisabled}
            style={({ pressed }) => [
              styles.askSubmit,
              {
                backgroundColor: colors.accentSubtle,
                opacity: inputDisabled ? 0.4 : pressed ? 0.6 : 1,
              },
            ]}
          >
            {inputLoading ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Ionicons name="arrow-forward" size={19} color={colors.accent} />
            )}
          </Pressable>
        </View>

        {!result && error && (
          <View style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
            <Text style={[styles.noticeText, { color: colors.text }]}>{error}</Text>
          </View>
        )}

        {result && followUpError && (
          <Text style={[styles.followUpError, { color: colors.accent }]}>{followUpError}</Text>
        )}

        {!result && !loading && items.length === 0 && (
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
                <Text style={[styles.suggestText, { color: colors.text }]} numberOfLines={2}>
                  {suggestion}
                </Text>
                <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
              </Pressable>
            ))}
          </View>
        )}

        {loading && (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>{loadingLabel}</Text>
          </View>
        )}

        {result && activeAnswer && !loading && (
          <View style={styles.resultWrap}>
            <View style={styles.answerEntriesStack}>
              {answerEntries.map(renderAnswerEntry)}
            </View>
          </View>
        )}

        {!result && !loading && items.length > 0 && (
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

        {!result && items.length > 0 && (
          <View style={styles.recentBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Recent questions</Text>
            {items.map(item => {
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    setCurrent(item);
                    setError(null);
                    setFollowUpText('');
                    setFollowUpError(null);
                    setSelectedAnswerId(null);
                    setExpandedAnswerId(null);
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
                    <Text style={[styles.recentQuestion, { color: colors.text }]} numberOfLines={2}>
                      {item.question}
                    </Text>
                    <Text style={[styles.recentMeta, { color: colors.textSecondary }]}>
                      {formatRelativeTime(item.createdAt)} · {item.passages.length} passages
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  headerActions: {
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
  topicBox: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  topicHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topicLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  topicQuestion: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_600SemiBold',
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
  askInput: {
    flex: 1,
    minHeight: 40,
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'SourceSerif4_400Regular',
    paddingVertical: 0,
  },
  followUpAskInput: {
    minHeight: 38,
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
  resultWrap: {
    gap: 12,
  },
  answerEntriesStack: {
    gap: 10,
  },
  answerEntryCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 1,
  },
  answerEntryCardSelected: {
    borderRadius: 16,
  },
  answerEntryHeader: {
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  answerEntryTitleWrap: {
    flex: 1,
  },
  answerEntryQuestion: {
    fontSize: 16,
    lineHeight: 23,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  answerEntryBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 18,
  },
  answerEntryAnswer: {
    gap: 10,
    paddingTop: 2,
  },
  resultKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  answerText: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
  },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 10,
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
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SourceSerif4_400Regular',
  },
  inlinePassageList: {
    gap: 0,
  },
  inlinePassage: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 13,
    gap: 6,
  },
  inlinePassageText: {
    fontSize: 15.5,
    lineHeight: 23,
  },
  passageNote: {
    fontSize: 13,
    lineHeight: 19,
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
