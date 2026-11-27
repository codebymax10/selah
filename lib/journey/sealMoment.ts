import { READING_PATH } from '@/constants/bookJourneys/path';
import { dayEndsChapter, type Journey } from '@/lib/journey/types';

// What a sealed day adds to the ceremony (pure): a small milestone line, and
// whether this is a peak worth spending a store-review ask on. Near goals keep
// the first week from feeling like day 1 of 65: day 3, the first chapter, a full week, the end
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

  // A chapter split into short days (Mark 1) finishes on its last part.
  const chapter = dayEndsChapter(journey, dayIndex) ? journey.days[dayIndex]?.chapter : undefined;
  const section = READING_PATH.find(s => s.starterKey && s.starterKey === journey.starterKey);
  const part = section?.parts?.find(p => p.lastChapter === chapter && p.lastChapter !== section.lastChapter);
  if (part) return { milestone: `Part done · ${part.title}`, peak: true };

  const daysDone = journey.days.filter(d => d.completed || d.index === dayIndex).length;
  // The road's first chapter, finished (Day 4 on the ramp, right before the
  // Snapshot quiz): the first rate-app peak (Nov 27, 2026; it was day 3). The
  // ask waits for Home, so it lands after the quiz, the high point of week one.
  const firstSection = READING_PATH[0];
  if (chapter != null && section === firstSection && chapter === firstSection.firstChapter && daysDone > 1) {
    return { milestone: 'First chapter done', peak: true };
  }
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
  // Played after a chapter's LAST day: Mark 1's quiz follows its fourth short day.
  if (!dayEndsChapter(journey, dayIndex)) return null;
  const chapter = journey.days[dayIndex]?.chapter;
  const section = READING_PATH.find(s => s.starterKey && s.starterKey === journey.starterKey);
  const quiz = section?.specials.find(sp => sp.kind === 'quiz' && sp.afterChapter === chapter);
  if (!section || !quiz) return null;
  const key = `${section.key}:${chapter}:quiz`;
  // The first quiz sat after Mark 2 until Nov 2026.
  const legacyDone = key === 'mark:1:quiz' && stopsDone['mark:2:quiz'] != null;
  return stopsDone[key] != null || legacyDone ? null : key;
}
