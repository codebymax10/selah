import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import type { AskPassage } from '@/lib/bibleAsk';
import { clearAskHistoryData, readAskHistoryData, subscribeLocalData, writeAskHistoryData } from '@/lib/localDataStore';
import { clearRemoteAskHistory, deleteRemoteByClientId, scheduleUserDataSync } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';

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

// Synchronous snapshot of the persisted history, primed at boot (see
// LocalDataPrimeGate). Without it the Ask landing first paints its empty-state
// ("Try asking" rows), then swaps to the recent-questions list a tick later
// when AsyncStorage resolves — a visible flash on the tab's first open.
let snapshot: AskHistoryItem[] | null = null;

export async function primeAskHistorySnapshot(): Promise<void> {
  snapshot = await readAskHistoryData();
}

export function useAskHistory() {
  const { user, isSignedIn } = useAuth();
  const itemsRef = useRef<AskHistoryItem[]>(snapshot ?? []);
  const [items, setItems] = useState<AskHistoryItem[]>(() => snapshot ?? []);

  const persist = useCallback((next: AskHistoryItem[], sync = true) => {
    snapshot = next;
    itemsRef.current = next;
    setItems(next);
    writeAskHistoryData(next, false).catch(() => {});
    if (sync && user && isSignedIn) scheduleUserDataSync(user.id);
  }, [user, isSignedIn]);

  const saveResult = useCallback((result: Omit<AskHistoryItem, 'id' | 'createdAt' | 'followUps'>) => {
    const item: AskHistoryItem = {
      ...result,
      id: `ask-${Date.now()}`,
      createdAt: Date.now(),
      followUps: [],
    };

    persist([item, ...itemsRef.current].slice(0, MAX_RECENT_ASK_ITEMS));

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

    persist(itemsRef.current.map(item => (
      item.id === itemId
        ? { ...item, followUps: [...item.followUps, followUp] }
        : item
    )));

    return followUp;
  }, [persist]);

  const deleteItem = useCallback((itemId: string) => {
    persist(itemsRef.current.filter(item => item.id !== itemId), false);
    if (user && isSignedIn) deleteRemoteByClientId(user.id, 'ask_history', itemId);
  }, [persist, user, isSignedIn]);

  const clearAll = useCallback(() => {
    snapshot = [];
    itemsRef.current = [];
    setItems([]);
    clearAskHistoryData().catch(() => {});
    if (user && isSignedIn) clearRemoteAskHistory(user.id).catch(() => {});
  }, [user, isSignedIn]);

  const refresh = useCallback(async () => {
    const next = await readAskHistoryData();
    snapshot = next;
    itemsRef.current = next;
    setItems(next);
  }, []);

  useEffect(() => {
    refresh();
    return subscribeLocalData('askHistory', refresh);
  }, [refresh]);

  return { items, saveResult, addFollowUp, deleteItem, clearAll, refresh };
}
