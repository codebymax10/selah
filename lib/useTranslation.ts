import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import { useState, useCallback, useEffect } from 'react';
import { useFocusEffect } from 'expo-router';
import type { Translation } from '@/constants/BibleBooks';
import {
  readTranslationData,
  subscribeLocalData,
  writeTranslationData,
} from '@/lib/localDataStore';
import { syncLocalPreferences } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';

const DEFAULT: Translation = 'nlt';
const listeners = new Set<(translation: Translation) => void>();

// Synchronous snapshot of the persisted translation, primed at boot. Mirrors
// useLastRead's snapshot so the Bible reader's first render uses the reader's
// actual translation — the cache key depends on it, so a stale 'nlt' default
// would miss the cache and show a spinner for a reader on, say, KJV.
let snapshot: Translation | null = null;

export async function primeTranslationSnapshot(): Promise<Translation> {
  snapshot = await readTranslationData();
  return snapshot;
}

export function useTranslation(): [Translation, (t: Translation) => void] {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const [translation, setTranslationState] = useState<Translation>(() => snapshot ?? DEFAULT);

  useEffect(() => {
    listeners.add(setTranslationState);
    return () => {
      listeners.delete(setTranslationState);
    };
  }, [isCurrent]);

  const setTranslation = useCallback((t: Translation) => {
    if (!isCurrent()) return;
    snapshot = t;
    writeTranslationData(t, false).catch(() => {});
    listeners.forEach(listener => listener(t));
    if (user && isSignedIn) syncLocalPreferences(user.id);
  }, [isCurrent, user, isSignedIn]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readTranslationData();
      if (!mounted || !isCurrent()) return;
      snapshot = next;
      listeners.forEach(listener => listener(next));
    };
    refresh();
    const unsubscribe = subscribeLocalData('translation', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isCurrent]);

  // Persistent tab screens (e.g. Home) mount once and are frozen while another
  // tab is active, so an in-memory change made elsewhere may not reach them. Re-
  // reading on focus guarantees a screen always reflects the current translation
  // when the reader returns to it.
  useFocusEffect(
    useCallback(() => {
      readTranslationData().then(next => {
        if (!isCurrent()) return;
        snapshot = next;
        listeners.forEach(listener => listener(next));
      }).catch(() => {});
    }, [isCurrent]),
  );

  return [translation, setTranslation];
}
