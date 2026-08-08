import type { Translation } from '@/constants/BibleBooks';

export type PendingAnswerView = {
  answerId: string;
  passageCount: number;
  translation: Translation;
};

// Tracks the final step of the Ask funnel without confusing layout with
// visibility. An answer is viewable only after its expanded card has laid out,
// and it counts as viewed only while Ask is focused and the app is foregrounded.
export class PendingAnswerViewTracker {
  private readonly pending = new Map<string, PendingAnswerView>();
  private readonly laidOut = new Set<string>();

  remember(view: PendingAnswerView): void {
    this.pending.set(view.answerId, view);
  }

  markLaidOut(answerId: string, isVisible: boolean): PendingAnswerView | null {
    if (!this.pending.has(answerId)) return null;
    this.laidOut.add(answerId);
    return isVisible ? this.consume(answerId) : null;
  }

  consumeLaidOut(answerId: string): PendingAnswerView | null {
    return this.laidOut.has(answerId) ? this.consume(answerId) : null;
  }

  private consume(answerId: string): PendingAnswerView | null {
    const view = this.pending.get(answerId) ?? null;
    if (view) {
      this.pending.delete(answerId);
      this.laidOut.delete(answerId);
    }
    return view;
  }
}
