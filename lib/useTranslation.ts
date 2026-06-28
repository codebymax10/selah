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

const DEFAULT: Translation = 'web';
const listeners = new Set<(translation: Translation) => void>();

// Synchronous snapshot of the persisted translation, primed at boot. Mirrors
// useLastRead's snapshot so the Bible reader's first render uses the reader's
// actual translation — the cache key depends on it, so a stale 'web' default
// would miss the cache and show a spinner for a reader on, say, KJV.
let snapshot: Translation | null = null;

export async function primeTranslationSnapshot(): Promise<Translation> {
  snapshot = await readTranslationData();
  return snapshot;
}

export function useTranslation(): [Translation, (t: Translation) => void] {
  const { user, isSignedIn } = useAuth();
  const [translation, setTranslationState] = useState<Translation>(() => snapshot ?? DEFAULT);

  useEffect(() => {
    listeners.add(setTranslationState);
    return () => {
      listeners.delete(setTranslationState);
    };
  }, []);

  const setTranslation = useCallback((t: Translation) => {
    snapshot = t;
    writeTranslationData(t, false).catch(() => {});
    listeners.forEach(listener => listener(t));
    if (user && isSignedIn) syncLocalPreferences(user.id);
  }, [user, isSignedIn]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readTranslationData();
      snapshot = next;
      if (!mounted) return;
      listeners.forEach(listener => listener(next));
    };
    refresh();
    const unsubscribe = subscribeLocalData('translation', refresh);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Persistent tab screens (e.g. Home) mount once and are frozen while another
  // tab is active, so an in-memory change made elsewhere may not reach them. Re-
  // reading on focus guarantees a screen always reflects the current translation
  // when the reader returns to it.
  useFocusEffect(
    useCallback(() => {
      readTranslationData().then(next => {
        snapshot = next;
        listeners.forEach(listener => listener(next));
      }).catch(() => {});
    }, []),
  );

  return [translation, setTranslation];
}
