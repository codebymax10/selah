import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import type { AskPassage } from '@/lib/bibleAsk';
import { readAskHistoryData, subscribeLocalData, writeAskHistoryData } from '@/lib/localDataStore';
import { clearRemoteAskHistory, deleteRemoteByClientId, scheduleUserDataSync } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';
import { createScopedCollectionStore } from '@/lib/scopedCollectionStore';
import { useLocalDataOwner } from '@/lib/useLocalDataOwner';

export type AskFollowUp = {
  id: string;
  question: string;
  answer: string;
  // Verses this follow-up surfaced anew (deduped against earlier passages in the
  // thread). May be empty — a clarifying follow-up often needs no new Scripture.
  passages: AskPassage[];
  createdAt: number;
};

export type AskHistoryItem = {
  id: string;
  question: string;
  answer: string;
  passages: AskPassage[];
  translation: Translation;
  createdAt: number;
  followUps: AskFollowUp[];
};

const MAX_RECENT_ASK_ITEMS = 20;

const store = createScopedCollectionStore<AskHistoryItem[]>([], readAskHistoryData, writeAskHistoryData);

export const primeAskHistorySnapshot = store.refresh;

export function useAskHistory() {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const items = useSyncExternalStore(store.subscribe, store.getSnapshot);

  const persist = useCallback((update: (current: AskHistoryItem[]) => AskHistoryItem[], sync = true) => {
    if (!isCurrent()) return;
    store.mutate(update);
    if (sync && user && isSignedIn) scheduleUserDataSync(user.id);
  }, [isCurrent, user, isSignedIn]);

  const saveResult = useCallback((result: Omit<AskHistoryItem, 'id' | 'createdAt' | 'followUps'> & { followUps?: AskFollowUp[] }) => {
    const item: AskHistoryItem = {
      ...result,
      id: `ask-${Date.now()}`,
      createdAt: Date.now(),
      followUps: result.followUps ?? [],
    };

    persist(current => [item, ...current].slice(0, MAX_RECENT_ASK_ITEMS));

    return item;
  }, [persist]);

  const addFollowUp = useCallback((itemId: string, question: string, answer: string, passages: AskPassage[]) => {
    const followUp: AskFollowUp = {
      id: `ask-followup-${Date.now()}`,
      question,
      answer,
      passages,
      createdAt: Date.now(),
    };

    persist(current => current.map(item => (
      item.id === itemId
        ? { ...item, followUps: [...item.followUps, followUp] }
        : item
    )));

    return followUp;
  }, [persist]);

  const deleteItem = useCallback((itemId: string) => {
    if (!isCurrent()) return;
    persist(current => current.filter(item => item.id !== itemId), false);
    if (user && isSignedIn) deleteRemoteByClientId(user.id, 'ask_history', itemId);
  }, [persist, isCurrent, user, isSignedIn]);

  const clearAll = useCallback(() => {
    if (!isCurrent()) return;
    persist(() => [], false);
    if (user && isSignedIn) clearRemoteAskHistory(user.id).catch(() => {});
  }, [persist, isCurrent, user, isSignedIn]);

  const refresh = store.refresh;

  useEffect(() => {
    refresh();
    return subscribeLocalData('askHistory', refresh);
  }, [refresh]);

  return { items, saveResult, addFollowUp, deleteItem, clearAll, refresh };
}
