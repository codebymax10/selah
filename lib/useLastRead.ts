import { useState, useCallback, useEffect } from 'react';
import {
  readLastReadData,
  subscribeLocalData,
  writeLastReadData,
  type LastRead,
} from '@/lib/localDataStore';
import { syncLocalProgress } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';

const DEFAULT: LastRead = { bookId: 'genesis', chapter: 1 };
const listeners = new Set<(lastRead: LastRead) => void>();

export function useLastRead(): [LastRead, (lr: LastRead) => void] {
  const { user, isSignedIn } = useAuth();
  const [lastRead, setLastReadState] = useState<LastRead>(DEFAULT);

  const setLastRead = useCallback((lr: LastRead) => {
    writeLastReadData(lr, false).catch(() => {});
    listeners.forEach(listener => listener(lr));
    if (user && isSignedIn) syncLocalProgress(user.id);
  }, [user, isSignedIn]);

  useEffect(() => {
    listeners.add(setLastReadState);
    let mounted = true;
    const refresh = async () => {
      const next = await readLastReadData();
      if (!mounted) return;
      listeners.forEach(listener => listener(next));
    };
    refresh();
    const unsubscribe = subscribeLocalData('lastRead', refresh);
    return () => {
      mounted = false;
      listeners.delete(setLastReadState);
      unsubscribe();
    };
  }, []);

  return [lastRead, setLastRead];
}
