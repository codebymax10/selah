import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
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
  const isCurrent = useLocalDataOwner();
  const itemsRef = useRef<ReadingHistoryItem[]>([]);
  const [items, setItems] = useState<ReadingHistoryItem[]>([]);

  const record = useCallback((bookId: string, chapter: number) => {
    if (!isCurrent()) return;
    const next = [
      { bookId, chapter, visitedAt: Date.now() },
      ...itemsRef.current.filter(item => !(item.bookId === bookId && item.chapter === chapter)),
    ].slice(0, MAX_READING_HISTORY);
    if (!isCurrent()) return;
    itemsRef.current = next;
    setItems(next);
    writeReadingHistoryData(next, false).catch(() => {});
  }, [isCurrent]);

  const clearAll = useCallback(() => {
    if (!isCurrent()) return;
    itemsRef.current = [];
    setItems([]);
    clearReadingHistoryData().catch(() => {});
  }, [isCurrent]);

  const refresh = useCallback(async () => {
    const next = await readReadingHistoryData();
    if (!isCurrent()) return;
    itemsRef.current = next;
    setItems(next);
  }, [isCurrent]);

  useEffect(() => {
    refresh();
    return subscribeLocalData('readingHistory', refresh);
  }, [refresh]);

  return { items, record, clearAll, refresh };
}
