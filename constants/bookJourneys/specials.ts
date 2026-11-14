// Content for the road's special stops (see ROAD.md and path.ts): the detours
// and the quizzes. Each entry is keyed by its path stop, e.g. 'mark:4:detour'
// or 'mark:2:quiz' (section key, the chapter it follows, kind). The screens
// that show these aren't built yet; this is their text.

export type PassageRange = {
  bookId: string;
  bookName: string;
  chapter: number;
  verseStart: number;
  /** Omit to read to the end of the chapter. */
  verseEnd?: number;
};

export type DetourContent = {
  key: string;
  /** Same as the stop's title in path.ts. */
  title: string;
  /** 10-90 chars, a concrete scene, no quote marks, no n:n references. */
  hook: string;
  /** What the reader reads; one range per chapter (Jonah 1-2 is two). */
  passages: PassageRange[];
  /** 40-90 words: why we've stepped off the road, and the background needed. */
  intro: string;
  /** 2-4 notes, as on a book day; `chapter` says which passage it sits in. */
  marks: { chapter: number; verse: number; phrase: string; note: string }[];
  /** 100-150 words: the link that makes it click, then back to the road. */
  explanation: string;
};

export type VerseRef = { bookId: string; chapter: number; verse: number };

export type QuizCard = {
  /** What the card shows: a scene, a line, a text message, a postcard. */
  prompt: string;
  /** 2-5 choices, short. */
  options: string[];
  /** Index into options. */
  answer: number;
  /** The guide's one line after answering, up to 120 chars. The app shows
   *  the verse at `ref` in the reader's translation beneath it. */
  reveal: string;
  ref: VerseRef;
};

export type QuizContent = {
  key: string;
  /** Same as the stop's title in path.ts. */
  title: string;
  /** How it plays (ROAD.md), e.g. 'tap the scene', 'drag onto a box'. */
  mechanic: string;
  /** One or two sentences before the first card, up to 40 words. */
  intro: string;
  /** 4-5 cards, easy on purpose. */
  cards: QuizCard[];
  /** The last card: the "oh" moment. */
  twist: { prompt: string; reveal: string; ref: VerseRef };
};

// Detours and quizzes live in their own files so they can be written apart.
export { DETOURS } from '@/constants/bookJourneys/detours';
export { QUIZZES } from '@/constants/bookJourneys/quizzes';
