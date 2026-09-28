export type VerseTarget = {
  verse: number;
  verseEnd?: number;
  /** The chapter the target belongs to — set by a caller that can fire while
   *  the reader is already open (a widget tap), so the reader can take it on
   *  the spot when that chapter is the one on screen. */
  bookId?: string;
  chapter?: number;
};

let _target: VerseTarget | null = null;
const listeners = new Set<() => void>();

export function setVerseTarget(
  verse: number,
  verseEnd?: number,
  place?: { bookId: string; chapter: number },
) {
  _target = { verse, verseEnd, ...place };
  listeners.forEach(listener => listener());
}
export function clearVerseTarget() {
  _target = null;
}
export function consumeVerseTarget(): VerseTarget | null {
  const t = _target;
  _target = null;
  return t;
}
export function peekVerseTarget(): VerseTarget | null {
  return _target;
}
export function subscribeVerseTarget(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
