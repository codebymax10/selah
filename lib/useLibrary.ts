import { useSyncExternalStore, useCallback, useEffect } from 'react';
import type { AskPassage } from '@/lib/bibleAsk';
import type { BibleChatMessage } from '@/lib/bibleExplain';
import {
  readLibraryData,
  subscribeLocalData,
  writeLibraryData,
  type LibraryData,
} from '@/lib/localDataStore';
import {
  clearRemoteLibrary,
  deleteRemoteByClientId,
  deleteRemoteHighlight,
  deleteRemoteNote,
  scheduleUserDataSync,
} from '@/lib/userDataSync';
import { useAuth } from '@/lib/AuthContext';
import { createScopedCollectionStore } from '@/lib/scopedCollectionStore';
import { useLocalDataOwner } from '@/lib/useLocalDataOwner';

export interface SavedHighlight {
  id: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  /** Inclusive end verse when the highlight spans a range (e.g. 8:1-3).
   *  Absent for a single-verse highlight. The item is keyed by the start `verse`. */
  verseEnd?: number;
  verseText: string;
  color: string;
  translation: string;
  savedAt: number;
}

export interface SavedNote {
  id: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  /** Exact selected verses. Older notes omit this and fall back to the
   *  inclusive `verse`/`verseEnd` range. */
  verseNumbers?: number[];
  /** Inclusive end verse when the note covers a range (e.g. 8:1-3).
   *  Also stores the last selected verse for a noncontiguous note. Absent for
   *  a single-verse note. The item is keyed by the start `verse`. */
  verseEnd?: number;
  verseText: string;
  noteText: string;
  translation: string;
  savedAt: number;
}

export interface SavedReflection {
  id: string;
  bookId: string;
  bookName: string;
  chapter: number;
  chapterText: string;
  questions: string[];
  answers: string[];
  /** The companion's one-line close, when this reflection came from a journey day. */
  response?: string;
  translation: string;
  savedAt: number;
}

export interface SavedInsight {
  id: string;
  question: string;
  answer: string;
  passages: AskPassage[];
  translation: string;
  savedAt: number;
  // Where it was saved from: the Ask tab (absent/'ask') or the Bible reader's
  // Explain sheet ('explain'). Same record shape either way; the Library
  // presents them as separate categories (Insights vs Explanations).
  source?: 'ask' | 'explain';
  // The conversation that followed the root question/answer — Ask follow-ups
  // or the explanation sheet's ask-anything exchanges — so a saved item
  // reopens with its full chat intact.
  chat?: BibleChatMessage[];
}

const store = createScopedCollectionStore<LibraryData>(
  { highlights: [], notes: [], reflections: [], insights: [] },
  readLibraryData,
  writeLibraryData,
);

export const primeLibrarySnapshot = store.refresh;

export function useLibrary() {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const { highlights, notes, reflections, insights } = useSyncExternalStore(store.subscribe, store.getSnapshot);

  const persist = useCallback((patch: Partial<LibraryData>, sync = true) => {
    if (!isCurrent()) return;
    const next = store.mutate(current => ({ ...current, ...patch }));
    if (sync && user && isSignedIn) scheduleUserDataSync(user.id);
    return next;
  }, [isCurrent, user, isSignedIn]);

  const saveHighlight = useCallback((h: Omit<SavedHighlight, 'id' | 'savedAt'>) => {
    if (!isCurrent()) return;
    const start = h.verse;
    const end = h.verseEnd ?? h.verse;
    // Replace every existing highlight whose range OVERLAPS the new one — not
    // just one sharing the exact start verse. Highlighting 6–8 over an existing
    // 5–7 must clear the 5–7 item; leaving it behind makes it re-color verses
    // 6–7 on the next chapter rebuild and resurface when the newer highlight is
    // later deleted (the "ghost" that reverts to a color you thought you replaced).
    const overlaps = (x: SavedHighlight) =>
      x.bookId === h.bookId &&
      x.chapter === h.chapter &&
      x.translation === h.translation &&
      x.verse <= end &&
      (x.verseEnd ?? x.verse) >= start;
    const removed = store.getSnapshot().highlights.filter(overlaps);
    const kept = store.getSnapshot().highlights.filter(x => !overlaps(x));
    persist({
      highlights: [...kept, { ...h, id: `${h.bookId}-${h.chapter}-${h.verse}-${h.translation}`, savedAt: Date.now() }],
    });
    // A removed item that started on a DIFFERENT verse keeps its own start-verse
    // key, so the new highlight's upsert won't overwrite it and the set-union
    // sync would pull it back from the server. Tombstone those so the replacement
    // survives a round-trip. The same-start item shares the new key — the upsert
    // overwrites it — so it needs no tombstone (and tombstoning it would race the
    // upsert and delete the just-saved highlight).
    if (user && isSignedIn) {
      for (const x of removed) {
        if (x.verse !== h.verse) deleteRemoteHighlight(user.id, x.bookId, x.chapter, x.verse, x.translation);
      }
    }
  }, [persist, isCurrent, user, isSignedIn]);

  const deleteHighlight = useCallback((bookId: string, chapter: number, verse: number, translation: string) => {
    if (!isCurrent()) return;
    const next = store.getSnapshot().highlights.filter(
      x => !(x.bookId === bookId && x.chapter === chapter && x.verse === verse && x.translation === translation)
    );
    persist({ highlights: next }, false);
    if (user && isSignedIn) deleteRemoteHighlight(user.id, bookId, chapter, verse, translation);
  }, [persist, isCurrent, user, isSignedIn]);

  const saveNote = useCallback((n: Omit<SavedNote, 'id' | 'savedAt'>) => {
    const existing = store.getSnapshot().notes.find(
      x => x.bookId === n.bookId && x.chapter === n.chapter && x.verse === n.verse && x.translation === n.translation
    );
    const next = existing
      ? store.getSnapshot().notes.map(x =>
          x.id === existing.id ? { ...x, ...n, noteText: n.noteText, savedAt: Date.now() } : x
        )
      : [...store.getSnapshot().notes, { ...n, id: `note-${n.bookId}-${n.chapter}-${n.verse}-${n.translation}`, savedAt: Date.now() }];
    persist({ notes: next });
  }, [persist]);

  const deleteNote = useCallback((id: string) => {
    if (!isCurrent()) return;
    persist({ notes: store.getSnapshot().notes.filter(x => x.id !== id) }, false);
    if (user && isSignedIn) deleteRemoteNote(user.id, id);
  }, [persist, isCurrent, user, isSignedIn]);

  const updateNote = useCallback((id: string, text: string) => {
    persist({
      notes: store.getSnapshot().notes.map(x => x.id === id ? { ...x, noteText: text, savedAt: Date.now() } : x),
    });
  }, [persist]);

  const saveReflection = useCallback((r: Omit<SavedReflection, 'id' | 'savedAt'>) => {
    const id = `reflection-${r.bookId}-${r.chapter}-${Date.now()}`;
    persist({ reflections: [...store.getSnapshot().reflections, { ...r, id, savedAt: Date.now() }] });
  }, [persist]);

  const updateReflection = useCallback((id: string, answers: string[]) => {
    persist({
      reflections: store.getSnapshot().reflections.map(x => x.id === id ? { ...x, answers, savedAt: Date.now() } : x),
    });
  }, [persist]);

  const deleteReflection = useCallback((id: string) => {
    if (!isCurrent()) return;
    persist({ reflections: store.getSnapshot().reflections.filter(x => x.id !== id) }, false);
    if (user && isSignedIn) deleteRemoteByClientId(user.id, 'reflections', id);
  }, [persist, isCurrent, user, isSignedIn]);

  const saveInsight = useCallback((i: Omit<SavedInsight, 'id' | 'savedAt'>) => {
    const id = `insight-${Date.now()}`;
    persist({ insights: [{ ...i, id, savedAt: Date.now() }, ...store.getSnapshot().insights] });
  }, [persist]);

  const deleteInsight = useCallback((id: string) => {
    if (!isCurrent()) return;
    persist({ insights: store.getSnapshot().insights.filter(x => x.id !== id) }, false);
    if (user && isSignedIn) deleteRemoteByClientId(user.id, 'saved_insights', id);
  }, [persist, isCurrent, user, isSignedIn]);

  const updateInsightChat = useCallback((id: string, chat: BibleChatMessage[]) => {
    persist({
      insights: store.getSnapshot().insights.map(x => x.id === id ? { ...x, chat, savedAt: Date.now() } : x),
    });
  }, [persist]);

  const refresh = store.refresh;

  const clearAll = useCallback(() => {
    if (!isCurrent()) return;
    persist({ highlights: [], notes: [], reflections: [], insights: [] }, false);
    if (user && isSignedIn) clearRemoteLibrary(user.id);
  }, [persist, isCurrent, user, isSignedIn]);

  useEffect(() => {
    refresh();
    return subscribeLocalData('library', refresh);
  }, [refresh]);

  return {
    highlights,
    notes,
    reflections,
    insights,
    saveHighlight,
    deleteHighlight,
    saveNote,
    deleteNote,
    updateNote,
    saveReflection,
    updateReflection,
    deleteReflection,
    saveInsight,
    deleteInsight,
    updateInsightChat,
    refresh,
    clearAll,
  };
}
