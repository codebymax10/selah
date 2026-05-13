let _verse: number | null = null;

export function setVerseTarget(verse: number) { _verse = verse; }
export function consumeVerseTarget(): number | null {
  const v = _verse;
  _verse = null;
  return v;
}
