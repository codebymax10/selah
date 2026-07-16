import { useState, useCallback, useEffect, useRef } from 'react';
import type { AskPassage } from '@/lib/bibleAsk';
import type { BibleChatMessage } from '@/lib/bibleExplain';
import {
  clearLibraryData,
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

// Synchronous snapshot of the persisted library, primed at boot (see
// LocalDataPrimeGate). Without it every consumer first paints with an empty
// library and repaints a tick later when AsyncStorage resolves — highlights
// pop into the open chapter, saved marks flick on in Ask, the Library tab
// flashes its empty state.
let snapshot: LibraryData | null = null;

export async function primeLibrarySnapshot(): Promise<void> {
  snapshot = await readLibraryData();
}

export function useLibrary() {
  const { user, isSignedIn } = useAuth();
  const dataRef = useRef<LibraryData>(snapshot ?? { highlights: [], notes: [], reflections: [], insights: [] });
  const [highlights, setHighlights] = useState<SavedHighlight[]>(() => snapshot?.highlights ?? []);
  const [notes, setNotes] = useState<SavedNote[]>(() => snapshot?.notes ?? []);
  const [reflections, setReflections] = useState<SavedReflection[]>(() => snapshot?.reflections ?? []);
  const [insights, setInsights] = useState<SavedInsight[]>(() => snapshot?.insights ?? []);

  const applyData = useCallback((data: LibraryData) => {
    snapshot = data;
    dataRef.current = data;
    setHighlights(data.highlights);
    setNotes(data.notes);
    setReflections(data.reflections);
    setInsights(data.insights);
  }, []);

  const persist = useCallback((patch: Partial<LibraryData>, sync = true) => {
    const next = { ...dataRef.current, ...patch };
    applyData(next);
    writeLibraryData(next, false).catch(() => {});
    if (sync && user && isSignedIn) scheduleUserDataSync(user.id);
    return next;
  }, [applyData, user, isSignedIn]);

  const saveHighlight = useCallback((h: Omit<SavedHighlight, 'id' | 'savedAt'>) => {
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
    const removed = dataRef.current.highlights.filter(overlaps);
    const kept = dataRef.current.highlights.filter(x => !overlaps(x));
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
  }, [persist, user, isSignedIn]);

  const deleteHighlight = useCallback((bookId: string, chapter: number, verse: number, translation: string) => {
    const next = dataRef.current.highlights.filter(
      x => !(x.bookId === bookId && x.chapter === chapter && x.verse === verse && x.translation === translation)
    );
    persist({ highlights: next }, false);
    if (user && isSignedIn) deleteRemoteHighlight(user.id, bookId, chapter, verse, translation);
  }, [persist, user, isSignedIn]);

  const saveNote = useCallback((n: Omit<SavedNote, 'id' | 'savedAt'>) => {
    const existing = dataRef.current.notes.find(
      x => x.bookId === n.bookId && x.chapter === n.chapter && x.verse === n.verse && x.translation === n.translation
    );
    const next = existing
      ? dataRef.current.notes.map(x =>
          x.id === existing.id ? { ...x, ...n, noteText: n.noteText, savedAt: Date.now() } : x
        )
      : [...dataRef.current.notes, { ...n, id: `note-${n.bookId}-${n.chapter}-${n.verse}-${n.translation}`, savedAt: Date.now() }];
    persist({ notes: next });
  }, [persist]);

  const deleteNote = useCallback((id: string) => {
    persist({ notes: dataRef.current.notes.filter(x => x.id !== id) }, false);
    if (user && isSignedIn) deleteRemoteNote(user.id, id);
  }, [persist, user, isSignedIn]);

  const updateNote = useCallback((id: string, text: string) => {
    persist({
      notes: dataRef.current.notes.map(x => x.id === id ? { ...x, noteText: text, savedAt: Date.now() } : x),
    });
  }, [persist]);

  const saveReflection = useCallback((r: Omit<SavedReflection, 'id' | 'savedAt'>) => {
    const id = `reflection-${r.bookId}-${r.chapter}-${Date.now()}`;
    persist({ reflections: [...dataRef.current.reflections, { ...r, id, savedAt: Date.now() }] });
  }, [persist]);

  const updateReflection = useCallback((id: string, answers: string[]) => {
    persist({
      reflections: dataRef.current.reflections.map(x => x.id === id ? { ...x, answers, savedAt: Date.now() } : x),
    });
  }, [persist]);

  const deleteReflection = useCallback((id: string) => {
    persist({ reflections: dataRef.current.reflections.filter(x => x.id !== id) }, false);
    if (user && isSignedIn) deleteRemoteByClientId(user.id, 'reflections', id);
  }, [persist, user, isSignedIn]);

  const saveInsight = useCallback((i: Omit<SavedInsight, 'id' | 'savedAt'>) => {
    const id = `insight-${Date.now()}`;
    persist({ insights: [{ ...i, id, savedAt: Date.now() }, ...dataRef.current.insights] });
  }, [persist]);

  const deleteInsight = useCallback((id: string) => {
    persist({ insights: dataRef.current.insights.filter(x => x.id !== id) }, false);
    if (user && isSignedIn) deleteRemoteByClientId(user.id, 'saved_insights', id);
  }, [persist, user, isSignedIn]);

  const updateInsightChat = useCallback((id: string, chat: BibleChatMessage[]) => {
    persist({
      insights: dataRef.current.insights.map(x => x.id === id ? { ...x, chat, savedAt: Date.now() } : x),
    });
  }, [persist]);

  const refresh = useCallback(async () => {
    applyData(await readLibraryData());
  }, [applyData]);

  const clearAll = useCallback(() => {
    const empty = { highlights: [], notes: [], reflections: [], insights: [] };
    applyData(empty);
    clearLibraryData().catch(() => {});
    if (user && isSignedIn) clearRemoteLibrary(user.id);
  }, [applyData, user, isSignedIn]);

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
