import { useState, useCallback, useEffect, useRef } from 'react';
import type { AskPassage } from '@/lib/bibleAsk';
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
}

export function useLibrary() {
  const { user, isSignedIn } = useAuth();
  const dataRef = useRef<LibraryData>({ highlights: [], notes: [], reflections: [], insights: [] });
  const [highlights, setHighlights] = useState<SavedHighlight[]>([]);
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [reflections, setReflections] = useState<SavedReflection[]>([]);
  const [insights, setInsights] = useState<SavedInsight[]>([]);

  const applyData = useCallback((data: LibraryData) => {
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
    const filtered = dataRef.current.highlights.filter(
      x => !(x.bookId === h.bookId && x.chapter === h.chapter && x.verse === h.verse && x.translation === h.translation)
    );
    persist({ highlights: [...filtered, { ...h, id: `${h.bookId}-${h.chapter}-${h.verse}-${h.translation}`, savedAt: Date.now() }] });
  }, [persist]);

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
    refresh,
    clearAll,
  };
}
