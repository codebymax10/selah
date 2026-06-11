// One-shot hand-off of a suggested question from Home to the Ask tab,
// mirroring the verseTarget pattern.
let _question: string | null = null;

export function setAskPrefill(question: string) { _question = question; }
export function consumeAskPrefill(): string | null {
  const q = _question;
  _question = null;
  return q;
}
