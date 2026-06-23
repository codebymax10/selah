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

// Whether the live text needs to be fetched, or the bundled fallback suffices.
// KJV is the bundled wording, so a passage that already has its KJV fallback text
// needs no fetch — EXCEPT when the fallback is blank (e.g. a saved highlight whose
// text was never captured), where we must fetch even under KJV or the surface
// renders an empty quote.
export function shouldFetchPassage(
  hasPassage: boolean,
  fallback: string,
  translation: Translation,
): boolean {
  if (!hasPassage) return false;
  if (translation === 'kjv') return fallback.trim() === '';
  return true;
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
    const willFetch = shouldFetchPassage(!!passage, fallback, translation);
    // Reset to the bundled fallback when the verse itself changes, or when KJV is
    // the source of truth and no fetch will replace it. On a translation-only
    // switch we keep the current text until the new one loads, so the card
    // doesn't flash KJV mid-swap.
    if (passageChanged || (translation === 'kjv' && !willFetch)) setText(fallback);
    if (!willFetch || !passage) return;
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
