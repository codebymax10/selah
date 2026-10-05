import { Platform } from 'react-native';
import { SelahWidgets } from '@/modules/liquid-glass';
import {
  readJourneyData,
  readLastReadData,
  readLibraryData,
  readTranslationData,
} from '@/lib/localDataStore';
import { readFirstReading } from '@/lib/firstReading';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';
import { STARTER_JOURNEYS, suggestNextJourney } from '@/constants/StarterJourneys';
import { resolveStarterVerses } from '@/lib/notifications/scheduler';
import { setPersonProperties } from '@/lib/analytics';
import {
  buildWidgetSnapshot,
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

async function runSync(): Promise<void> {
  const [library, journeyState, translation, lastRead, profile] = await Promise.all([
    readLibraryData(),
    readJourneyData(),
    readTranslationData(),
    readLastReadData(),
    readOnboardingProfile(),
  ]);
  const now = new Date();
  const journey = journeyState.active;
  // The curated openers in the reader's translation — the same wording the Home
  // card fetches and the notification scheduler bakes.
  const [starters, suggestion] = await Promise.all([
    resolveStarterVerses(translation),
    journey ? Promise.resolve(null) : journeySuggestion(journeyState.history),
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
