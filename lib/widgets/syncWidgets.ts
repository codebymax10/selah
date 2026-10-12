import { Platform } from 'react-native';
import { SelahWidgets } from '@/modules/liquid-glass';
import {
  readJourneyData,
  readLastReadData,
  readLibraryData,
  readTranslationData,
  readWidgetChoiceData,
} from '@/lib/localDataStore';
import { fetchChapter } from '@/lib/bibleApi';
import { selectAvailablePassageVerses } from '@/lib/selectPassageVerses';
import type { Translation } from '@/constants/BibleBooks';
import { readFirstReading } from '@/lib/firstReading';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';
import { STARTER_JOURNEYS, suggestNextJourney } from '@/constants/StarterJourneys';
import { resolveStarterVerses } from '@/lib/notifications/scheduler';
import { setPersonProperties } from '@/lib/analytics';
import {
  buildWidgetSnapshot,
  votdKey,
  votdRefsAhead,
  type JourneySuggestionSummary,
} from '@/lib/widgets/widgetSnapshot';

// Keeps the iOS widgets' snapshot (see widgetSnapshot.ts) in step with the
// reader's data. Driven by WidgetGate in app/_layout.tsx: on launch, on every
// foreground/background, and whenever the journey, library, translation, or
// reading position changes. Best-effort — a widget must never crash the app.

const DEBOUNCE_MS = 500;

let running = false;
let pending = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastSent: string | null = null;
let kindsReported = false;

// The same "what's next" Home offers once there's no active plan (see
// HomeScreen's nextSuggestion), summarized for the widget.
async function journeySuggestion(
  history: Awaited<ReturnType<typeof readJourneyData>>['history'],
): Promise<JourneySuggestionSummary | null> {
  if (history.length > 0) {
    const next = suggestNextJourney(history[0], history);
    return next.kind === 'starter'
      ? { title: next.starter.title, subtitle: next.starter.subtitle }
      : { title: 'Shape your own', subtitle: 'A path in your own words, built around what is on your heart.' };
  }
  const firstReading = await readFirstReading();
  const starter = firstReading?.phase === 'ready'
    ? STARTER_JOURNEYS.find(s => s.key === firstReading.starterKey)
    : null;
  return starter ? { title: starter.title, subtitle: starter.subtitle } : null;
}

// The Verse of the Day texts for the next two weeks, in the reader's
// translation. Only today's is a real read; the days ahead are prefetches —
// licensed translations then come from the proxy's cache only (no upstream
// quota) and the public ones stay inside the reader's prefetch budget (they
// give up on a 429 instead of waiting) — so the reader's own chapter turns are
// never starved. Chapters land in the reader's cache, so later syncs are free.
// A chapter that couldn't be had rests for a while rather than being asked for
// on every foreground. Capped in time: whatever misses is left out, and the
// widget shows Home's verse that day.
const VOTD_FETCH_CONCURRENCY = 2;
const VOTD_FETCH_BUDGET_MS = 8_000;
const VOTD_RETRY_AFTER_MS = 30 * 60_000;
const votdMissedAt = new Map<string, number>();

async function resolveVotdTexts(now: Date, translation: Translation): Promise<Map<string, string>> {
  const texts = new Map<string, string>();
  const queue = votdRefsAhead(now).map((ref, i) => ({ ref, prefetch: i > 0 }));
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { ref, prefetch } = item;
      const missKey = `${translation} ${ref.bookId} ${ref.chapter}`;
      if (Date.now() - (votdMissedAt.get(missKey) ?? 0) < VOTD_RETRY_AFTER_MS) continue;
      try {
        const chapter = await fetchChapter(ref.bookId, ref.chapter, translation, { prefetch });
        const verses = selectAvailablePassageVerses(chapter.verses, ref.verse, ref.verse) ?? [];
        const text = verses.map(v => v.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
        if (text) texts.set(votdKey(ref), text);
      } catch {
        votdMissedAt.set(missKey, Date.now());
      }
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(Array.from({ length: VOTD_FETCH_CONCURRENCY }, worker)),
    new Promise<void>(resolve => { timer = setTimeout(resolve, VOTD_FETCH_BUDGET_MS); }),
  ]).finally(() => clearTimeout(timer));
  queue.length = 0;
  return new Map(texts);
}

async function runSync(): Promise<void> {
  const [library, journeyState, translation, lastRead, profile, widgetChoice] = await Promise.all([
    readLibraryData(),
    readJourneyData(),
    readTranslationData(),
    readLastReadData(),
    readOnboardingProfile(),
    readWidgetChoiceData(),
  ]);
  const now = new Date();
  const journey = journeyState.active;
  // The curated openers in the reader's translation — the same wording the Home
  // card fetches and the notification scheduler bakes.
  const [starters, suggestion, votdTexts] = await Promise.all([
    resolveStarterVerses(translation),
    journey ? Promise.resolve(null) : journeySuggestion(journeyState.history),
    resolveVotdTexts(now, translation),
  ]);
  const snapshot = buildWidgetSnapshot({
    now,
    highlights: library.highlights,
    firstNeed: profile?.needs?.[0],
    starters,
    journey,
    hasHistory: journeyState.history.length > 0,
    suggestion,
    lastRead,
    votdTexts,
    chosen: widgetChoice,
  });
  // Every write reloads the widgets' timelines; skip the identical ones (the
  // write time alone always differs).
  const comparable = JSON.stringify({ ...snapshot, writtenAt: 0 });
  if (comparable !== lastSent) {
    const ok = await SelahWidgets.setSnapshot(JSON.stringify(snapshot));
    if (ok) lastSent = comparable;
  }
  // Analytics only — never awaited: WidgetKit's configuration query can take
  // its time (or not answer at all), and awaiting it would hold the sync lock.
  if (!kindsReported) {
    kindsReported = true;
    SelahWidgets.installedKinds()
      .then(kinds => setPersonProperties({ widget_kinds: kinds.length ? kinds.join(',') : 'none' }))
      .catch(() => {});
  }
}

// A stalled pass (a hung fetch) must not hold the lock forever and freeze every
// later update, so each pass gets a deadline; the next trigger simply retries.
const PASS_DEADLINE_MS = 20_000;

function withDeadline(work: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>(resolve => {
    timer = setTimeout(resolve, PASS_DEADLINE_MS);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

/** Rebuild and publish the snapshot now. Coalesces overlapping calls. */
export async function syncWidgets(): Promise<void> {
  if (Platform.OS !== 'ios' || !SelahWidgets.available) return;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (running) {
    pending = true;
    return;
  }
  running = true;
  try {
    do {
      pending = false;
      try {
        await withDeadline(runSync());
      } catch {
        // Swallow — a stale widget is fine; a crash is not.
      }
    } while (pending);
  } finally {
    running = false;
  }
}

/** Coalesced sync for chatty triggers: opening a chapter fires several (its
 *  place, the library refresh, focus). The first starts a short timer and the
 *  rest join it rather than restarting it, so a burst can't keep pushing the
 *  update back; the pass reads the latest data whenever it runs. */
export function scheduleWidgetSync(): void {
  if (Platform.OS !== 'ios' || !SelahWidgets.available) return;
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    syncWidgets();
  }, DEBOUNCE_MS);
}
