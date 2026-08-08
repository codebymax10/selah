export type VerseTarget = { verse: number; verseEnd?: number };

let _target: VerseTarget | null = null;

export function setVerseTarget(verse: number, verseEnd?: number) {
  _target = { verse, verseEnd };
}
export function clearVerseTarget() {
  _target = null;
}
export function consumeVerseTarget(): VerseTarget | null {
  const t = _target;
  _target = null;
  return t;
}
