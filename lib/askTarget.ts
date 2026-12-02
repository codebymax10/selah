import type { SavedInsight } from '@/lib/useLibrary';

// Cross-tab handoff (same pattern as verseTarget): the Library sets a saved
// insight here and navigates to the Ask tab, which consumes it on focus and
// opens it as an answered question.
let _target: SavedInsight | null = null;

export function setAskTarget(insight: SavedInsight) {
  _target = insight;
}

export function consumeAskTarget(): SavedInsight | null {
  const t = _target;
  _target = null;
  return t;
}

// A question handed over to ask straight away (a book day's "Ask Selah"
// prompt). The Ask tab consumes it on focus and submits it like a tapped
// suggestion.
let _question: string | null = null;

export function setAskQuestion(question: string) {
  _question = question;
}

export function consumeAskQuestion(): string | null {
  const q = _question;
  _question = null;
  return q;
}
