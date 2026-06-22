import { useEffect, useRef, useState } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import { fetchPassageVerses } from '@/lib/bibleApi';

export type PassageRef = {
  bookId: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
};

function passageKey(p: PassageRef | null): string {
  return p ? `${p.bookId}:${p.chapter}:${p.verse}:${p.verseEnd ?? ''}` : '';
}

// Returns a curated passage's text in the app's current translation, as a clean
// quote (no verse numbers). `fallback` is the KJV text bundled with the passage:
// it shows instantly, and is kept verbatim when the translation IS KJV or when
// the live fetch fails — so a curated verse never blanks out, even offline.
//
// Passing a null `passage` (e.g. nothing selected yet, or the source is a saved
// highlight that should keep its own saved wording) short-circuits to fallback.
export function usePassageText(
  passage: PassageRef | null,
  fallback: string,
  translation: Translation,
): string {
  const [text, setText] = useState(fallback);
  const key = passageKey(passage);
  const prevKey = useRef(key);

  useEffect(() => {
    const passageChanged = prevKey.current !== key;
    prevKey.current = key;
    // Reset to the bundled KJV text only when the verse itself changes or the
    // translation is KJV. On a translation-only switch we keep the current text
    // until the new one loads, so the card doesn't flash KJV mid-swap.
    if (passageChanged || translation === 'kjv') setText(fallback);
    if (!passage || translation === 'kjv') return;
    let cancelled = false;
    fetchPassageVerses(passage.bookId, passage.chapter, passage.verse, passage.verseEnd, translation)
      .then(verses => {
        if (cancelled || verses.length === 0) return;
        const joined = verses.map(v => v.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
        if (joined) setText(joined);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key, translation, fallback]);

  return text;
}
