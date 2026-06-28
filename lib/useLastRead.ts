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

// Synchronous snapshot of the persisted last-read, primed at boot (see
// primeLastReadSnapshot). It lets the Bible reader initialize to the reader's
// actual chapter on its very first render instead of the pre-hydration default,
// so a returning reader never flashes Genesis 1 before their chapter loads.
let snapshot: LastRead | null = null;

// Read last-read from disk once at boot and cache it synchronously. Called from
// the boot gate after the per-user storage scope is active.
export async function primeLastReadSnapshot(): Promise<LastRead> {
  snapshot = await readLastReadData();
  return snapshot;
}

export function useLastRead(): [LastRead, (lr: LastRead) => void] {
  const { user, isSignedIn } = useAuth();
  const [lastRead, setLastReadState] = useState<LastRead>(() => snapshot ?? DEFAULT);

  const setLastRead = useCallback((lr: LastRead) => {
    snapshot = lr;
    writeLastReadData(lr, false).catch(() => {});
    listeners.forEach(listener => listener(lr));
    if (user && isSignedIn) syncLocalProgress(user.id);
  }, [user, isSignedIn]);

  useEffect(() => {
    listeners.add(setLastReadState);
    let mounted = true;
    const refresh = async () => {
      const next = await readLastReadData();
      snapshot = next;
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
