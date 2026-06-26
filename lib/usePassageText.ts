import { useEffect, useRef, useState } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import { fetchPassageVerses } from '@/lib/bibleApi';
import { passageVerseRange } from '@/lib/passageRange';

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
    // Show the fallback whenever the verse changes, or whenever no fetch will
    // replace it — including a null passage (the caller is just echoing its own
    // saved text) or KJV (the bundled wording IS the source of truth). Without
    // the `!willFetch` case, a fallback that arrives AFTER mount — e.g. the Home
    // "worth returning to" card resolving its highlight a tick later, under any
    // non-KJV translation — never reaches `text`, which stays the empty string
    // captured by `useState` at mount, rendering a blank quote. The one case we
    // must NOT reset is a translation-only switch with a real passage (willFetch
    // true, same key): there we keep the current text until the new one loads so
    // the card doesn't flash the old translation mid-swap.
    if (passageChanged || !willFetch) setText(fallback);
    if (!willFetch || !passage) return;
    let cancelled = false;
    const { start, end } = passageVerseRange(passage);
    fetchPassageVerses(passage.bookId, passage.chapter, start, end, translation)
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
