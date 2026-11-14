import { READING_PATH } from '@/constants/bookJourneys/path';
import type { Journey } from '@/lib/journey/types';

// What a sealed day adds to the ceremony (pure): a small milestone line, and
// whether this is a peak worth spending a store-review ask on. Near goals keep
// the first week from feeling like day 1 of 57: day 3, a full week, the end
// of each part of the book, and streak landmarks.

export type SealMoment = { milestone: string | null; peak: boolean };

const STREAK_LANDMARKS = [7, 14, 30, 50, 100];

export function sealMoment(args: {
  journey: Pick<Journey, 'days' | 'starterKey'>;
  dayIndex: number;
  graduates: boolean;
  streakFrom: number;
  streakTo: number;
}): SealMoment {
  const { journey, dayIndex, graduates, streakFrom, streakTo } = args;
  if (graduates) return { milestone: null, peak: true };

  const chapter = journey.days[dayIndex]?.chapter;
  const section = READING_PATH.find(s => s.starterKey && s.starterKey === journey.starterKey);
  const part = section?.parts?.find(p => p.lastChapter === chapter && p.lastChapter !== section.lastChapter);
  if (part) return { milestone: `Part done · ${part.title}`, peak: true };

  const daysDone = journey.days.filter(d => d.completed || d.index === dayIndex).length;
  if (daysDone === 7) return { milestone: 'One week in', peak: true };
  if (daysDone === 3) return { milestone: 'Three days in', peak: false };

  if (streakTo > streakFrom && STREAK_LANDMARKS.includes(streakTo)) {
    return { milestone: `${streakTo} days in a row`, peak: true };
  }
  return { milestone: null, peak: false };
}

/** The road quiz played right after this chapter, if there is one still to play. */
export function quizAfterDay(
  journey: Pick<Journey, 'days' | 'starterKey'>,
  dayIndex: number,
  stopsDone: Readonly<Record<string, number>>,
): string | null {
  const chapter = journey.days[dayIndex]?.chapter;
  const section = READING_PATH.find(s => s.starterKey && s.starterKey === journey.starterKey);
  const quiz = section?.specials.find(sp => sp.kind === 'quiz' && sp.afterChapter === chapter);
  if (!section || !quiz) return null;
  const key = `${section.key}:${chapter}:quiz`;
  // The first quiz sat after Mark 2 until Nov 2026.
  const legacyDone = key === 'mark:1:quiz' && stopsDone['mark:2:quiz'] != null;
  return stopsDone[key] != null || legacyDone ? null : key;
}
