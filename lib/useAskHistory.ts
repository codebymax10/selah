import { Settings } from 'react-native';
import { useCallback, useState } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import type { AskPassage } from '@/lib/bibleAsk';

export type AskFollowUp = {
  id: string;
  question: string;
  answer: string;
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

const ASK_HISTORY_KEY = 'bible_ask_recent_v1';
const MAX_RECENT_ASK_ITEMS = 20;

function loadAskHistory(): AskHistoryItem[] {
  try {
    const raw = Settings.get(ASK_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistAskHistory(items: AskHistoryItem[]) {
  Settings.set({ [ASK_HISTORY_KEY]: JSON.stringify(items) });
}

export function useAskHistory() {
  const [items, setItems] = useState<AskHistoryItem[]>(loadAskHistory);

  const saveResult = useCallback((result: Omit<AskHistoryItem, 'id' | 'createdAt' | 'followUps'>) => {
    const item: AskHistoryItem = {
      ...result,
      id: `ask-${Date.now()}`,
      createdAt: Date.now(),
      followUps: [],
    };

    setItems(prev => {
      const next = [item, ...prev].slice(0, MAX_RECENT_ASK_ITEMS);
      persistAskHistory(next);
      return next;
    });

    return item;
  }, []);

  const addFollowUp = useCallback((itemId: string, question: string, answer: string) => {
    const followUp: AskFollowUp = {
      id: `ask-followup-${Date.now()}`,
      question,
      answer,
      createdAt: Date.now(),
    };

    setItems(prev => {
      const next = prev.map(item => (
        item.id === itemId
          ? { ...item, followUps: [...item.followUps, followUp] }
          : item
      ));
      persistAskHistory(next);
      return next;
    });

    return followUp;
  }, []);

  const deleteItem = useCallback((itemId: string) => {
    setItems(prev => {
      const next = prev.filter(item => item.id !== itemId);
      persistAskHistory(next);
      return next;
    });
  }, []);

  const refresh = useCallback(() => {
    setItems(loadAskHistory());
  }, []);

  return { items, saveResult, addFollowUp, deleteItem, refresh };
}
