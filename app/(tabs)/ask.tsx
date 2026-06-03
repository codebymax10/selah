import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { useTranslation } from '@/lib/useTranslation';
import { useLibrary } from '@/lib/useLibrary';
import { useLastRead } from '@/lib/useLastRead';
import { setVerseTarget } from '@/lib/verseTarget';
import { askBibleFollowUp, askBibleQuestion, type AskPassage } from '@/lib/bibleAsk';
import { useAskHistory, type AskHistoryItem } from '@/lib/useAskHistory';
import { useOnboardingProfile } from '@/lib/useOnboardingProfile';
import { BIBLE_TRANSLATIONS, getVisibleTranslations, hasHiddenTranslations } from '@/constants/BibleBooks';

const ASK_TRANSLATIONS = BIBLE_TRANSLATIONS.filter(t => t.scope !== 'new');

const SUGGESTIONS = [
  'What does the Bible say about anxiety?',
  'Where should I read about forgiveness?',
  'What is grace?',
  'How can I pray when I feel distant from God?',
];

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
  const [translationPickerVisible, setTranslationPickerVisible] = useState(false);
  const [showMoreTranslations, setShowMoreTranslations] = useState(false);

  useEffect(() => {
    if (!ASK_TRANSLATIONS.some(t => t.value === translation)) {
      setTranslation('kjv');
    }
  }, [translation, setTranslation]);

  useFocusEffect(useCallback(() => {
    refreshHistory();
    refreshLibrary();
  }, [refreshHistory, refreshLibrary]));

  const savedInsightByKey = useMemo(() => {
    return new Map(insights.map(item => [insightKey(item.question, item.answer), item]));
  }, [insights]);

  function openPassage(passage: AskPassage) {
    setVerseTarget(passage.verse);
    setLastRead({ bookId: passage.bookId, chapter: passage.chapter });
    router.navigate('/(tabs)/bible');
  }

  function toggleInsight(question: string, answer: string, passages: AskPassage[]) {
    const existing = savedInsightByKey.get(insightKey(question, answer));
    if (existing) {
      deleteInsight(existing.id);
      return;
    }

    saveInsight({
      question,
      answer,
      passages,
      translation,
    });
  }

  async function submitQuestion(text = query) {
    const question = text.trim();
    if (!question || loading) return;

    setQuery(question);
    setError(null);
    setLoading(true);
    setLoadingLabel('Finding relevant passages...');
    setFollowUpText('');
    setFollowUpError(null);

    try {
      setLoadingLabel('Reviewing the references...');
      const result = await askBibleQuestion(question, translation, profile?.experience);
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
  const visibleTranslations = getVisibleTranslations(ASK_TRANSLATIONS, showMoreTranslations);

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
                Scripture search
              </Text>
            )}
            {!result && (
              <Pressable
                onPress={() => setTranslationPickerVisible(true)}
                hitSlop={8}
                accessibilityLabel="Change Bible version"
                style={({ pressed }) => [
                  styles.translationPill,
                  { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Text style={[styles.translationText, { color: colors.accent }]}>{translation.toUpperCase()}</Text>
                <Ionicons name="chevron-down" size={13} color={colors.accent} />
              </Pressable>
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
                backgroundColor: colors.accent,
                opacity: inputDisabled ? 0.36 : pressed ? 0.76 : 1,
              },
            ]}
          >
            {inputLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="search" size={17} color="#fff" />
            )}
          </Pressable>
        </View>

        {result && followUpError && (
          <Text style={[styles.followUpError, { color: colors.accent }]}>{followUpError}</Text>
        )}

        {!result && !loading && (
          <View style={styles.suggestions}>
            {SUGGESTIONS.map(suggestion => (
              <Pressable
                key={suggestion}
                onPress={() => submitQuestion(suggestion)}
                style={({ pressed }) => [
                  styles.suggestionChip,
                  { backgroundColor: colors.accentSubtle, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text style={[styles.suggestionText, { color: colors.text }]}>{suggestion}</Text>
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

        {error && (
          <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
            <Ionicons name="alert-circle-outline" size={30} color={colors.textSecondary} />
            <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
            <Pressable
              onPress={() => submitQuestion()}
              style={[styles.retryButton, { backgroundColor: colors.accentSubtle }]}
            >
              <Text style={[styles.retryText, { color: colors.accent }]}>Try again</Text>
            </Pressable>
          </View>
        )}

        {result && activeAnswer && !loading && (
          <View style={styles.resultWrap}>
            <View style={styles.answerEntriesStack}>
              {answerEntries.map(renderAnswerEntry)}
            </View>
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
      <Modal
        visible={translationPickerVisible}
        animationType="fade"
        transparent
        onRequestClose={() => {
          setTranslationPickerVisible(false);
          setShowMoreTranslations(false);
        }}
      >
        <Pressable
          style={styles.overlay}
          onPress={() => {
            setTranslationPickerVisible(false);
            setShowMoreTranslations(false);
          }}
        >
          <View style={[styles.translationSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.translationSheetTitle, { color: colors.textSecondary }]}>
              BIBLE VERSION
            </Text>
            {visibleTranslations.map(({ label, value, description }) => {
              const active = translation === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => {
                    setTranslation(value);
                    setTranslationPickerVisible(false);
                    setShowMoreTranslations(false);
                  }}
                  style={({ pressed }) => [styles.translationRow, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <View style={styles.translationRowText}>
                    <Text style={[styles.translationRowLabel, { color: active ? colors.accent : colors.text }]}>
                      {label}
                    </Text>
                    <Text style={[styles.translationRowName, { color: colors.textSecondary }]} numberOfLines={1}>
                      {description}
                    </Text>
                  </View>
                  {active && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                </Pressable>
              );
            })}
            {!showMoreTranslations && hasHiddenTranslations(ASK_TRANSLATIONS) && (
              <Pressable
                onPress={() => setShowMoreTranslations(true)}
                style={({ pressed }) => [
                  styles.showMoreTranslationsRow,
                  { borderTopColor: colors.tabBarBorder, opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Text style={[styles.showMoreTranslationsText, { color: colors.accent }]}>Show more translations</Text>
                <Ionicons name="chevron-down" size={15} color={colors.accent} />
              </Pressable>
            )}
          </View>
        </Pressable>
      </Modal>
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
  translationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 3,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  translationText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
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
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: 560,
    gap: 8,
  },
  suggestionChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  suggestionText: {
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
  errorBox: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 10,
  },
  errorText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  retryButton: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  translationSheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    paddingTop: 20,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  translationSheetTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  translationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  translationRowText: {
    flex: 1,
  },
  translationRowLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  translationRowName: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  showMoreTranslationsRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  showMoreTranslationsText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
