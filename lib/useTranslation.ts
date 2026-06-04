import { useState, useCallback, useEffect } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import {
  readTranslationData,
  subscribeLocalData,
  writeTranslationData,
} from '@/lib/localDataStore';
import { syncLocalPreferences } from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';

const DEFAULT: Translation = 'kjv';
const listeners = new Set<(translation: Translation) => void>();

export function useTranslation(): [Translation, (t: Translation) => void] {
  const { user } = useAuth();
  const [translation, setTranslationState] = useState<Translation>(DEFAULT);

  useEffect(() => {
    listeners.add(setTranslationState);
    return () => {
      listeners.delete(setTranslationState);
    };
  }, []);

  const setTranslation = useCallback((t: Translation) => {
    writeTranslationData(t, false).catch(() => {});
    listeners.forEach(listener => listener(t));
    if (user) syncLocalPreferences(user.id);
  }, [user]);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const next = await readTranslationData();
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

  return [translation, setTranslation];
}
