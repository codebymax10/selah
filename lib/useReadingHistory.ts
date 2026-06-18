import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearReadingHistoryData,
  readReadingHistoryData,
  subscribeLocalData,
  writeReadingHistoryData,
} from '@/lib/localDataStore';

export type ReadingHistoryItem = {
  bookId: string;
  chapter: number;
  visitedAt: number;
};

const MAX_READING_HISTORY = 50;

export function useReadingHistory() {
  const itemsRef = useRef<ReadingHistoryItem[]>([]);
  const [items, setItems] = useState<ReadingHistoryItem[]>([]);

  const record = useCallback((bookId: string, chapter: number) => {
    const next = [
      { bookId, chapter, visitedAt: Date.now() },
      ...itemsRef.current.filter(item => !(item.bookId === bookId && item.chapter === chapter)),
    ].slice(0, MAX_READING_HISTORY);
    itemsRef.current = next;
    setItems(next);
    writeReadingHistoryData(next, false).catch(() => {});
  }, []);

  const clearAll = useCallback(() => {
    itemsRef.current = [];
    setItems([]);
    clearReadingHistoryData().catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    const next = await readReadingHistoryData();
    itemsRef.current = next;
    setItems(next);
  }, []);

  useEffect(() => {
    refresh();
    return subscribeLocalData('readingHistory', refresh);
  }, [refresh]);

  return { items, record, clearAll, refresh };
}
