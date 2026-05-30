import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { useTranslation } from '@/lib/useTranslation';
import { useLibrary } from '@/lib/useLibrary';
import { useLastRead } from '@/lib/useLastRead';
import { setVerseTarget } from '@/lib/verseTarget';
import { askBibleFollowUp, askBibleQuestion, type AskPassage } from '@/lib/bibleAsk';
import { useAskHistory, type AskFollowUp, type AskHistoryItem } from '@/lib/useAskHistory';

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

export default function AskScreen() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [translation] = useTranslation();
  const [, setLastRead] = useLastRead();
  const { insights, saveInsight, deleteInsight, refresh: refreshLibrary } = useLibrary();
  const { items, saveResult, addFollowUp, refresh: refreshHistory } = useAskHistory();

  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState<AskHistoryItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Finding passages...');
  const [error, setError] = useState<string | null>(null);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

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
    setLoadingLabel('Finding passages...');
    setFollowUpOpen(false);
    setFollowUpText('');
    setFollowUpError(null);

    try {
      setLoadingLabel('Preparing answer...');
      const result = await askBibleQuestion(question, translation);
      const item = saveResult(result);
      setCurrent(item);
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

    setFollowUpLoading(true);
    setFollowUpError(null);

    try {
      const answer = await askBibleFollowUp({
        originalQuestion: current.question,
        previousAnswer: current.answer,
        passages: current.passages,
        followUpQuestion: question,
        translation: current.translation,
      });
      const followUp = addFollowUp(current.id, question, answer);
      setCurrent({ ...current, followUps: [...current.followUps, followUp] });
      setFollowUpText('');
      setFollowUpOpen(false);
    } catch (e: unknown) {
      setFollowUpError(e instanceof Error ? e.message : 'Follow-up failed - please try again');
    } finally {
      setFollowUpLoading(false);
    }
  }

  function renderPassage(passage: AskPassage) {
    return (
      <View
        key={`${passage.bookId}-${passage.chapter}-${passage.verse}`}
        style={[styles.passageCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}
      >
        <View style={styles.passageHeader}>
          <Text style={[styles.passageRef, { color: colors.accent }]}>
            {passage.bookName} {passage.chapter}:{passage.verse}
          </Text>
          <Pressable
            onPress={() => openPassage(passage)}
            hitSlop={8}
            style={({ pressed }) => [styles.readBtn, { opacity: pressed ? 0.62 : 1 }]}
          >
            <Ionicons name="book-outline" size={13} color={colors.accent} />
            <Text style={[styles.readBtnText, { color: colors.accent }]}>Read</Text>
          </Pressable>
        </View>
        <Text style={[styles.passageText, { color: colors.text }]}>
          {'"'}{passage.text}{'"'}
        </Text>
        <Text style={[styles.passageNote, { color: colors.textSecondary }]}>
          {passage.relevanceNote}
        </Text>
      </View>
    );
  }

  function renderFollowUp(followUp: AskFollowUp, passages: AskPassage[]) {
    const saved = savedInsightByKey.has(insightKey(followUp.question, followUp.answer));
    return (
      <View key={followUp.id} style={[styles.followUpCard, { borderColor: colors.tabBarBorder }]}>
        <Text style={[styles.followUpQuestion, { color: colors.text }]}>{followUp.question}</Text>
        <Text style={[styles.followUpAnswer, { color: colors.textSecondary }]}>{followUp.answer}</Text>
        <Pressable
          onPress={() => toggleInsight(followUp.question, followUp.answer, passages)}
          style={({ pressed }) => [
            styles.secondaryAction,
            { borderColor: colors.accent + '66', opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={14} color={colors.accent} />
          <Text style={[styles.secondaryActionText, { color: colors.accent }]}>
            {saved ? 'Saved' : 'Save Insight'}
          </Text>
        </Pressable>
      </View>
    );
  }

  const result = current;
  const mainSaved = result ? savedInsightByKey.has(insightKey(result.question, result.answer)) : false;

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
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]}>Ask</Text>
          <View style={[styles.translationPill, { backgroundColor: colors.accentSubtle }]}>
            <Text style={[styles.translationText, { color: colors.accent }]}>{translation.toUpperCase()}</Text>
          </View>
        </View>

        <View style={[styles.askBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
          <TextInput
            style={[styles.askInput, { color: colors.text }]}
            placeholder="Ask a Bible question..."
            placeholderTextColor={colors.textSecondary}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => submitQuestion()}
            returnKeyType="search"
            multiline
            textAlignVertical="top"
          />
          <Pressable
            onPress={() => submitQuestion()}
            disabled={!query.trim() || loading}
            style={({ pressed }) => [
              styles.askSubmit,
              {
                backgroundColor: colors.accent,
                opacity: !query.trim() || loading ? 0.36 : pressed ? 0.76 : 1,
              },
            ]}
          >
            <Ionicons name="arrow-up" size={18} color="#fff" />
          </Pressable>
        </View>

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

        {result && !loading && (
          <View style={styles.resultWrap}>
            <View style={[styles.answerCard, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
              <Text style={[styles.resultKicker, { color: colors.accent }]}>Scripture answer</Text>
              <Text style={[styles.resultQuestion, { color: colors.text }]}>{result.question}</Text>
              <Text style={[styles.answerText, { color: colors.text }]}>{result.answer}</Text>
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => toggleInsight(result.question, result.answer, result.passages)}
                  style={({ pressed }) => [
                    styles.secondaryAction,
                    { borderColor: colors.accent + '66', opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <Ionicons name={mainSaved ? 'bookmark' : 'bookmark-outline'} size={14} color={colors.accent} />
                  <Text style={[styles.secondaryActionText, { color: colors.accent }]}>
                    {mainSaved ? 'Saved' : 'Save Insight'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setFollowUpOpen(open => !open)}
                  style={({ pressed }) => [
                    styles.primaryAction,
                    { backgroundColor: colors.accent, opacity: pressed ? 0.78 : 1 },
                  ]}
                >
                  <Ionicons name="return-down-forward-outline" size={15} color="#fff" />
                  <Text style={styles.primaryActionText}>Ask follow-up</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Passages</Text>
              {result.passages.map(renderPassage)}
            </View>

            {(followUpOpen || followUpError) && (
              <View style={[styles.followUpInputBox, { backgroundColor: colors.surface, borderColor: colors.tabBarBorder }]}>
                <TextInput
                  style={[styles.followUpInput, { color: colors.text }]}
                  placeholder="Ask a follow-up about these passages..."
                  placeholderTextColor={colors.textSecondary}
                  value={followUpText}
                  onChangeText={setFollowUpText}
                  multiline
                  textAlignVertical="top"
                />
                {followUpError && <Text style={[styles.followUpError, { color: colors.accent }]}>{followUpError}</Text>}
                <Pressable
                  onPress={submitFollowUp}
                  disabled={!followUpText.trim() || followUpLoading}
                  style={({ pressed }) => [
                    styles.followUpSubmit,
                    {
                      backgroundColor: colors.accent,
                      opacity: !followUpText.trim() || followUpLoading ? 0.36 : pressed ? 0.76 : 1,
                    },
                  ]}
                >
                  {followUpLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Text style={styles.followUpSubmitText}>Ask</Text>
                      <Ionicons name="arrow-up" size={15} color="#fff" />
                    </>
                  )}
                </Pressable>
              </View>
            )}

            {result.followUps.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Follow-ups</Text>
                {result.followUps.map(followUp => renderFollowUp(followUp, result.passages))}
              </View>
            )}
          </View>
        )}

        {items.length > 0 && (
          <View style={styles.recentBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Recent questions</Text>
            {items.map(item => {
              const active = current?.id === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    setCurrent(item);
                    setError(null);
                    setFollowUpOpen(false);
                    setFollowUpText('');
                    setFollowUpError(null);
                  }}
                  style={({ pressed }) => [
                    styles.recentRow,
                    {
                      backgroundColor: active ? colors.accentSubtle : colors.surface,
                      borderColor: colors.tabBarBorder,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View style={styles.recentBody}>
                    <Text style={[styles.recentQuestion, { color: active ? colors.accent : colors.text }]} numberOfLines={2}>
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
  },
  title: {
    fontSize: 22,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  translationPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  translationText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  askBox: {
    minHeight: 104,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  askInput: {
    flex: 1,
    minHeight: 74,
    maxHeight: 132,
    fontSize: 17,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
    paddingVertical: 0,
  },
  askSubmit: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  suggestionText: {
    fontSize: 13,
    fontWeight: '500',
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
    gap: 18,
  },
  answerCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 8,
  },
  resultKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  resultQuestion: {
    fontSize: 19,
    lineHeight: 25,
    fontFamily: 'SourceSerif4_600SemiBold',
  },
  answerText: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'SourceSerif4_400Regular',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  primaryActionText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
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
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  passageCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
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
  passageNote: {
    fontSize: 13,
    lineHeight: 19,
  },
  followUpInputBox: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 10,
  },
  followUpInput: {
    minHeight: 64,
    fontSize: 15,
    lineHeight: 22,
    paddingVertical: 0,
  },
  followUpError: {
    fontSize: 13,
    lineHeight: 18,
  },
  followUpSubmit: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 72,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  followUpSubmitText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  followUpCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    gap: 7,
  },
  followUpQuestion: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  followUpAnswer: {
    fontSize: 14,
    lineHeight: 21,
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
    fontWeight: '600',
  },
  recentMeta: {
    fontSize: 12,
  },
});
