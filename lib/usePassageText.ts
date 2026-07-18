import { useEffect, useState } from 'react';
import type { Translation } from '@/constants/BibleBooks';
import { fetchPassageVerses, getCachedPassageText } from '@/lib/bibleApi';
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

type PassageTextState = {
  text: string;
  loading: boolean;
};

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

// The best text available THIS render, with no awaiting: the live translation when
// its chapter is already cached (e.g. prefetched), otherwise the bundled fallback.
// Reading the cache synchronously is what lets a warmed passage paint in the right
// translation on the very first frame instead of flashing the KJV fallback and then
// swapping once a fetch returns.
function resolveSync(
  passage: PassageRef | null,
  fallback: string,
  translation: Translation,
): PassageTextState {
  if (!shouldFetchPassage(!!passage, fallback, translation) || !passage) {
    return { text: fallback, loading: false };
  }
  const { start, end } = passageVerseRange(passage);
  const cached = getCachedPassageText(
    passage.bookId,
    passage.chapter,
    start,
    end,
    translation,
  );
  return cached
    ? { text: cached, loading: false }
    : { text: fallback, loading: true };
}

// Returns a curated passage's text in the app's current translation, as a clean
// quote (no verse numbers). `fallback` is the KJV text bundled with the passage:
// it shows instantly, and is kept verbatim when the translation IS KJV or when
// the live fetch fails — so a curated verse never blanks out, even offline.
//
// Passing a null `passage` (e.g. nothing selected yet, or the source is a saved
// highlight that should keep its own saved wording) short-circuits to fallback.
export function usePassageTextState(
  passage: PassageRef | null,
  fallback: string,
  translation: Translation,
): PassageTextState {
  // Translation is part of the request identity. Otherwise a translation change
  // can inherit the previous request's "ready" state for one render.
  const key = `${passageKey(passage)}:${translation}`;
  const willFetch = shouldFetchPassage(!!passage, fallback, translation);
  const [state, setState] = useState(() => ({
    key,
    ...resolveSync(passage, fallback, translation),
  }));

  // Derive the displayed text DURING render (React's supported pattern for adjusting
  // state when inputs change) so a new — or just-cached — passage is correct on its
  // first painted frame, with no empty/wrong-translation flash an effect catches up
  // a tick later. Three cases:
  //  • the verse changed → adopt the cached translation if warm, else the fallback;
  //  • same verse, nothing to fetch (KJV, or a highlight echoing its own saved text)
  //    → adopt the fallback, which also picks up a fallback that only arrives a tick
  //    after mount (the Home "worth returning to" card resolving its highlight late);
  //  • same verse, a fetch IS pending (a translation-only switch) → keep the current
  //    text until the new translation lands, so the card never flashes mid-swap.
  let next = state;
  if (state.key !== key) {
    next = { key, ...resolveSync(passage, fallback, translation) };
  } else if (!willFetch && (fallback !== state.text || state.loading)) {
    next = { key, text: fallback, loading: false };
  }
  if (next !== state) setState(next);

  useEffect(() => {
    if (!willFetch || !passage || !next.loading) return;
    let cancelled = false;
    const { start, end } = passageVerseRange(passage);
    fetchPassageVerses(passage.bookId, passage.chapter, start, end, translation)
      .then(verses => {
        if (cancelled) return;
        const joined = verses.map(v => v.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
        setState(s => (
          s.key === key
            ? { ...s, text: joined || s.text, loading: false }
            : s
        ));
      })
      .catch(() => {
        if (!cancelled) {
          // Keep the bundled fallback when offline, but do not strand a loading
          // surface waiting for a request that has already failed.
          setState(s => (s.key === key ? { ...s, loading: false } : s));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, translation, fallback, willFetch, passage, next.loading]);

  return { text: next.text, loading: next.loading };
}

export function usePassageText(
  passage: PassageRef | null,
  fallback: string,
  translation: Translation,
): string {
  return usePassageTextState(passage, fallback, translation).text;
}
