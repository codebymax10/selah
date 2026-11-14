import { currentDayIndex, isJourneyComplete, type Journey } from '@/lib/journey/types';
import { readingMinutes } from '@/lib/journey/readingTime';
import { computeStreak, dayKey } from '@/lib/streak';
import type { NotificationContent } from '@/lib/notifications/dailyContent';

// The evening streak-saver (pure). One reminder at 8:30pm, only on a day that
// isn't read yet and only while there's a streak to keep. When today is
// already read it's queued for tomorrow evening instead, so a reader who
// doesn't open the app tomorrow still gets it. The scheduler rebuilds the
// queue on every foreground and every journey change, so reading drops it.

export const SAVER_HOUR = 20;
export const SAVER_MINUTE = 30;

function eveningOf(day: Date): Date {
  const at = new Date(day);
  at.setHours(SAVER_HOUR, SAVER_MINUTE, 0, 0);
  return at;
}

export function streakSaver(args: {
  readDays: Set<string>;
  journey: Journey | null;
  now: Date;
}): { at: Date; content: NotificationContent } | null {
  const { readDays, journey, now } = args;
  const todayStreak = computeStreak(readDays, dayKey(now));

  const target = new Date(now);
  if (todayStreak.readToday) target.setDate(target.getDate() + 1);
  const at = eveningOf(target);
  // Too close to (or past) tonight's slot: nothing to rescue today.
  if (at.getTime() - now.getTime() < 15 * 60_000) return null;

  const streak = computeStreak(readDays, dayKey(target));
  if (streak.current < 1 || streak.readToday) return null;

  const n = streak.current;
  const title = n < 2
    ? 'Keep your streak going'
    : streak.restAvailableToday
      ? `Keep your ${n}-day streak`
      : `Your ${n}-day streak ends tonight`;

  if (journey && journey.days.length > 0 && !isJourneyComplete(journey)) {
    const idx = currentDayIndex(journey);
    const day = journey.days[idx];
    const minutes = readingMinutes(day);
    return {
      at,
      content: {
        kind: 'journey',
        title,
        body: `${day.hook ?? day.theme}${minutes ? ` · about ${minutes} min` : ''}`,
        route: `/journey/${idx}`,
      },
    };
  }
  return {
    at,
    content: { kind: 'journey', title, body: 'A few minutes with today’s reading keeps it going.', route: '/(tabs)' },
  };
}
