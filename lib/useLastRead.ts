import { Settings, Platform } from 'react-native';
import { useState, useCallback } from 'react';

const BOOK_KEY = 'bible_last_book';
const CHAPTER_KEY = 'bible_last_chapter';

type LastRead = { bookId: string; chapter: number };
const DEFAULT: LastRead = { bookId: 'genesis', chapter: 1 };

export function useLastRead(): [LastRead, (lr: LastRead) => void] {
  const [lastRead, setLastReadState] = useState<LastRead>(() => {
    if (Platform.OS === 'ios') {
      const bookId = Settings.get(BOOK_KEY);
      const chapter = Settings.get(CHAPTER_KEY);
      if (typeof bookId === 'string' && typeof chapter === 'number' && chapter > 0) {
        return { bookId, chapter };
      }
    }
    return DEFAULT;
  });

  const setLastRead = useCallback((lr: LastRead) => {
    if (Platform.OS === 'ios') {
      Settings.set({ [BOOK_KEY]: lr.bookId, [CHAPTER_KEY]: lr.chapter });
    }
    setLastReadState(lr);
  }, []);

  return [lastRead, setLastRead];
}
