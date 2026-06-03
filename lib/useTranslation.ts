import { Settings, Platform } from 'react-native';
import { useState, useCallback } from 'react';
import { isTranslation, type Translation } from '@/constants/BibleBooks';

const STORAGE_KEY = 'bible_translation';
const DEFAULT: Translation = 'kjv';

function readTranslation(): Translation {
  if (Platform.OS === 'ios') {
    const val = Settings.get(STORAGE_KEY);
    return isTranslation(val) ? val : DEFAULT;
  }
  return DEFAULT;
}

export function useTranslation(): [Translation, (t: Translation) => void] {
  const [translation, setTranslationState] = useState<Translation>(readTranslation);

  const setTranslation = useCallback((t: Translation) => {
    if (Platform.OS === 'ios') Settings.set({ [STORAGE_KEY]: t });
    setTranslationState(t);
  }, []);

  return [translation, setTranslation];
}
