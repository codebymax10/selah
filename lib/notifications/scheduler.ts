// Local notification engine. No server, no push tokens: the app schedules a
// rolling window of dated local notifications on-device, recomputing it every
// time the app foregrounds. The verse a reader taps each morning is the same one
// the Home card shows that day (both come from lib/notifications/dailyContent).
//
// Why a rolling window instead of one repeating trigger: a repeating trigger
// can't vary its content, so it would show the same verse forever. We queue ~14
// distinct dated notifications (well under iOS's 64-pending cap) and top them up
// on each foreground, which keeps every day's ping personal.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Translation } from '@/constants/BibleBooks';
import { fetchPassageVerses } from '@/lib/bibleApi';
import {
  readJourneyData,
  readLibraryData,
  readNotificationPreferenceData,
  readNotificationRhythmData,
  readTranslationData,
} from '@/lib/localDataStore';
import { readOnboardingProfile, type CurrentNeed } from '@/lib/useOnboardingProfile';
import type { NotificationRhythm } from '@/lib/useNotificationRhythm';
import {
  applyStarterTexts,
  buildNotificationContent,
  STARTER_VERSES,
  type NotificationContent,
  type ReturnVerse,
} from '@/lib/notifications/dailyContent';
import { dayOfYear, isVerseDay } from '@/lib/notifications/cadence';
import { readFirstReading } from '@/lib/firstReading';
import { readLaterContent, readReadLater } from '@/lib/notifications/readLaterStore';
import { streakSaver } from '@/lib/notifications/streakSaver';
import { readRoadStops } from '@/lib/journey/roadStops';
import { readOpenedDays } from '@/lib/openedDays';
import { readingDayKeys } from '@/lib/streak';

const DAILY_WINDOW_DAYS = 14;
const ANDROID_CHANNEL_ID = 'daily-verse';

// ── Timing (pure, unit-testable) ─────────────────────────────────────────────

function rhythmBaseHour(rhythm: NotificationRhythm): number {
  return rhythm === 'evening' ? 21 : 8;
}

// Deterministic ±15-minute jitter seeded by the calendar day. A given date keeps
// a stable fire time across the many re-queues that happen as the app foregrounds
// ("around 8", never a robotic 08:00:00 — but not jumping around each launch).
export function jitterMinutes(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  const frac = x - Math.floor(x); // [0, 1)
  return Math.round((frac * 2 - 1) * 15); // [-15, 15]
}

/** Fire time for `today + dayOffset` at the reader's rhythm, plus organic jitter. */
export function computeFireDate(
  today: Date,
  dayOffset: number,
  rhythm: NotificationRhythm,
): Date {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  d.setDate(d.getDate() + dayOffset);
  d.setHours(rhythmBaseHour(rhythm), 0, 0, 0);
  d.setMinutes(d.getMinutes() + jitterMinutes(dayOfYear(d)));
  return d;
}

// ── Native setup ─────────────────────────────────────────────────────────────

// How a notification behaves while the app is foregrounded. Quiet by design —
// shown, but no badge, so it never feels like the app is nagging.
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Daily verse',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
  });
}

/**
 * Ask for OS notification permission. Only call this from a warm in-app moment
 * (the pre-prime), never cold — once denied, iOS won't show the dialog again.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  if (existing.status === 'denied' && !existing.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return requested.granted;
}

export async function hasNotificationPermission(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  return existing.granted;
}

// ── Scheduling ───────────────────────────────────────────────────────────────

// The curated starters' wording in the reader's translation, so the notification
// they tap matches the Home card they then see (which re-fetches curated text in
// the current translation). KJV is the bundled wording, so no work there. Each
// verse resolves through the chapter cache — warm after the first pass — and any
// failure keeps its bundled KJV text, so scheduling offline still queues a
// complete window. Also used by the iOS widget snapshot (lib/widgets/syncWidgets),
// so the widget's curated verse matches too.
export async function resolveStarterVerses(
  translation: Translation,
): Promise<Record<CurrentNeed, ReturnVerse> | undefined> {
  if (translation === 'kjv') return undefined;
  const texts: Partial<Record<CurrentNeed, string>> = {};
  await Promise.all(
    (Object.keys(STARTER_VERSES) as CurrentNeed[]).map(async need => {
      const v = STARTER_VERSES[need];
      try {
        const verses = await fetchPassageVerses(v.bookId, v.chapter, v.verse, v.verse, translation);
        texts[need] = verses.map(x => x.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
      } catch {
        // keep this verse's bundled KJV wording
      }
    }),
  );
  return applyStarterTexts(texts);
}

async function scheduleOne(content: NotificationContent, fireDate: Date): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: content.title,
      body: content.body,
      data: { route: content.route, kind: content.kind },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireDate,
      channelId: ANDROID_CHANNEL_ID,
    },
  });
}

/**
 * Rebuild the entire scheduled window from current data + preferences. Safe to
 * call often (it's the foreground hook): it cancels everything and re-queues.
 * Best-effort — a reminder must never crash the app, so all errors are swallowed.
 *
 * Coalescing guard: triggers can arrive in a burst (a foreground landing together
 * with a journey/library write), and two rebuilds interleaving could double-queue
 * the window (each cancels, then both schedule). So run at most one at a time; if
 * another request arrives mid-run, do exactly one more pass afterward so the final
 * queue still reflects the latest data.
 */
let rescheduleRunning = false;
let reschedulePending = false;

export async function rescheduleNotifications(): Promise<void> {
  if (rescheduleRunning) {
    reschedulePending = true;
    return;
  }
  rescheduleRunning = true;
  try {
    do {
      reschedulePending = false;
      await runReschedule();
    } while (reschedulePending);
  } finally {
    rescheduleRunning = false;
  }
}

async function runReschedule(): Promise<void> {
  try {
    const preference = await readNotificationPreferenceData();

    if (preference === 'off') {
      await Notifications.cancelAllScheduledNotificationsAsync();
      return;
    }

    // Only schedule if the OS has actually granted permission; we never prompt
    // from here (that's the pre-prime's job).
    if (!(await hasNotificationPermission())) {
      await Notifications.cancelAllScheduledNotificationsAsync();
      return;
    }

    await ensureAndroidChannel();

    const [rhythm, journeyState, library, profile, translation] = await Promise.all([
      readNotificationRhythmData(),
      readJourneyData(),
      readLibraryData(),
      readOnboardingProfile(),
      readTranslationData(),
    ]);
    const firstNeed = profile?.needs?.[0];
    // Resolve BEFORE cancelling the queue, so a slow fetch can't widen the
    // window in which no notifications are scheduled at all.
    const starters = await resolveStarterVerses(translation);
    const now = new Date();
    const firstReading = await readFirstReading();
    // "Remind me tonight" from Day 1 on Home: one extra reminder, dropped once
    // the day is read. Morning slots within 3 hours of it are skipped.
    const readLaterSaved = await readReadLater();
    const readLater = readLaterContent(readLaterSaved, journeyState.active, now);
    const readLaterAt = readLaterSaved?.at ?? 0;
    // The evening streak-saver: tonight if today isn't read, else tomorrow
    // evening. Dropped when a "remind me tonight" reminder is close to it.
    const [roadStops, openedDays] = await Promise.all([readRoadStops(), readOpenedDays()]);
    const readDays = readingDayKeys({
      journeys: [journeyState.active, ...journeyState.history, ...(journeyState.paused ?? [])],
      stopsDone: roadStops.done,
      openedDays,
    });
    const saver = streakSaver({ readDays, journey: journeyState.active, now });
    const saverDue = saver && !(readLater && Math.abs(saver.at.getTime() - readLaterAt) < 3 * 60 * 60_000) ? saver : null;

    await Notifications.cancelAllScheduledNotificationsAsync();

    const slots = Array.from({ length: DAILY_WINDOW_DAYS }, (_, i) => ({
      fireDate: computeFireDate(now, i, rhythm),
      dayOffset: i,
    }));

    // Each morning's kind is decided by its calendar date (isVerseDay): the
    // reading plan on ~80% of days, a saved verse the other ~20%. A daily reader
    // only ever receives the nearest queued ping (the window rebuilds on every
    // foreground, deferring the rest), so that reader experiences the 80/20 split.
    //
    // A LAPSED reader keeps receiving the deeper slots — and those are now
    // reading-plan pings too, not verses only, so a multi-day absence still pulls
    // them back to the journey. The journey day only advances in-app, so each of
    // those would otherwise repeat the identical "Day N"; buildNotificationContent
    // uses the slot's dayOffset (= days since last open) to shift past day two to a
    // warm "come back and continue" framing instead of a stuck repeat.
    for (const { fireDate, dayOffset } of slots) {
      if (fireDate.getTime() <= now.getTime()) continue; // can't schedule the past
      if (fireDate.getTime() < (firstReading?.reminderStartAt ?? 0)) continue;
      if (readLater && Math.abs(fireDate.getTime() - readLaterAt) < 3 * 60 * 60_000) continue;
      // An evening-rhythm reminder on the saver's evening: the saver replaces it.
      if (saverDue && Math.abs(fireDate.getTime() - saverDue.at.getTime()) < 3 * 60 * 60_000) continue;
      const content = buildNotificationContent({
        journey: journeyState.active,
        highlights: library.highlights,
        firstNeed,
        dayOffset,
        today: now,
        allowJourney: !isVerseDay(fireDate),
        starters,
      });
      if (content) {
        await scheduleOne(content, fireDate);
      }
    }
    if (readLater) await scheduleOne(readLater, new Date(readLaterAt));
    if (saverDue) await scheduleOne(saverDue.content, saverDue.at);
  } catch {
    // Swallow — scheduling is best-effort and must not surface to the reader.
  }
}

/** Turn notifications fully off and clear the queue (used when the toggle goes Off). */
export async function cancelAllNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // best-effort
  }
}
