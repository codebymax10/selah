import { useState, useCallback } from 'react';
import { Settings } from 'react-native';
import type { AskPassage } from '@/lib/bibleAsk';

export interface SavedHighlight {
  id: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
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

const HIGHLIGHTS_KEY = 'bible_highlights_v2';
const NOTES_KEY = 'bible_notes_v1';
const REFLECTIONS_KEY = 'bible_reflections_v1';
const INSIGHTS_KEY = 'bible_saved_insights_v1';

function loadHighlights(): SavedHighlight[] {
  try {
    const raw = Settings.get(HIGHLIGHTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadNotes(): SavedNote[] {
  try {
    const raw = Settings.get(NOTES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadReflections(): SavedReflection[] {
  try {
    const raw = Settings.get(REFLECTIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadInsights(): SavedInsight[] {
  try {
    const raw = Settings.get(INSIGHTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistHighlights(items: SavedHighlight[]) {
  Settings.set({ [HIGHLIGHTS_KEY]: JSON.stringify(items) });
}

function persistNotes(items: SavedNote[]) {
  Settings.set({ [NOTES_KEY]: JSON.stringify(items) });
}

function persistReflections(items: SavedReflection[]) {
  Settings.set({ [REFLECTIONS_KEY]: JSON.stringify(items) });
}

function persistInsights(items: SavedInsight[]) {
  Settings.set({ [INSIGHTS_KEY]: JSON.stringify(items) });
}

export function useLibrary() {
  const [highlights, setHighlights] = useState<SavedHighlight[]>(loadHighlights);
  const [notes, setNotes] = useState<SavedNote[]>(loadNotes);
  const [reflections, setReflections] = useState<SavedReflection[]>(loadReflections);
  const [insights, setInsights] = useState<SavedInsight[]>(loadInsights);

  const saveHighlight = useCallback((h: Omit<SavedHighlight, 'id' | 'savedAt'>) => {
    setHighlights(prev => {
      // One highlight per verse — replace if exists
      const filtered = prev.filter(
        x => !(x.bookId === h.bookId && x.chapter === h.chapter && x.verse === h.verse)
      );
      const next = [...filtered, { ...h, id: `${h.bookId}-${h.chapter}-${h.verse}`, savedAt: Date.now() }];
      persistHighlights(next);
      return next;
    });
  }, []);

  const deleteHighlight = useCallback((bookId: string, chapter: number, verse: number) => {
    setHighlights(prev => {
      const next = prev.filter(
        x => !(x.bookId === bookId && x.chapter === chapter && x.verse === verse)
      );
      persistHighlights(next);
      return next;
    });
  }, []);

  const saveNote = useCallback((n: Omit<SavedNote, 'id' | 'savedAt'>) => {
    setNotes(prev => {
      // One note per verse — replace if exists
      const existing = prev.find(
        x => x.bookId === n.bookId && x.chapter === n.chapter && x.verse === n.verse
      );
      let next: SavedNote[];
      if (existing) {
        next = prev.map(x =>
          x.id === existing.id ? { ...x, noteText: n.noteText, savedAt: Date.now() } : x
        );
      } else {
        const id = `note-${n.bookId}-${n.chapter}-${n.verse}-${Date.now()}`;
        next = [...prev, { ...n, id, savedAt: Date.now() }];
      }
      persistNotes(next);
      return next;
    });
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes(prev => {
      const next = prev.filter(x => x.id !== id);
      persistNotes(next);
      return next;
    });
  }, []);

  const updateNote = useCallback((id: string, text: string) => {
    setNotes(prev => {
      const next = prev.map(x => x.id === id ? { ...x, noteText: text, savedAt: Date.now() } : x);
      persistNotes(next);
      return next;
    });
  }, []);

  const saveReflection = useCallback((r: Omit<SavedReflection, 'id' | 'savedAt'>) => {
    setReflections(prev => {
      const id = `reflection-${r.bookId}-${r.chapter}-${Date.now()}`;
      const next = [...prev, { ...r, id, savedAt: Date.now() }];
      persistReflections(next);
      return next;
    });
  }, []);

  const updateReflection = useCallback((id: string, answers: string[]) => {
    setReflections(prev => {
      const next = prev.map(x => x.id === id ? { ...x, answers, savedAt: Date.now() } : x);
      persistReflections(next);
      return next;
    });
  }, []);

  const deleteReflection = useCallback((id: string) => {
    setReflections(prev => {
      const next = prev.filter(x => x.id !== id);
      persistReflections(next);
      return next;
    });
  }, []);

  const saveInsight = useCallback((i: Omit<SavedInsight, 'id' | 'savedAt'>) => {
    setInsights(prev => {
      const id = `insight-${Date.now()}`;
      const next = [{ ...i, id, savedAt: Date.now() }, ...prev];
      persistInsights(next);
      return next;
    });
  }, []);

  const deleteInsight = useCallback((id: string) => {
    setInsights(prev => {
      const next = prev.filter(x => x.id !== id);
      persistInsights(next);
      return next;
    });
  }, []);

  const refresh = useCallback(() => {
    setHighlights(loadHighlights());
    setNotes(loadNotes());
    setReflections(loadReflections());
    setInsights(loadInsights());
  }, []);

  const clearAll = useCallback(() => {
    persistHighlights([]);
    persistNotes([]);
    persistReflections([]);
    persistInsights([]);
    setHighlights([]);
    setNotes([]);
    setReflections([]);
    setInsights([]);
  }, []);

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
