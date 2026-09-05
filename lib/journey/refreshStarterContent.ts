import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import type { Journey, JourneyDay, JourneyState } from './types';

// Starter journeys copy their authored text into the plan at creation, so a
// reader mid-plan when the starter is rewritten would keep the old chapters
// forever. This re-syncs the AUTHORED fields (theme, hook, chapter, pause) of a
// starter-built journey to the current starter, day by day, and leaves every
// reader-owned field (completion, reflection, prayer) untouched. Pure and
// idempotent: returns the same object when nothing differs, so callers can
// compare by identity to decide whether to persist.
//
// Only same-shape starters are refreshed: if the starter's day count or a
// day's passage changed, the plan is a different journey and is left alone.

const AUTHORED_KEYS = ['theme', 'hook', 'explanation', 'pause'] as const;

export function refreshStarterJourney(journey: Journey): Journey {
  if (!journey.starterKey) return journey;
  const starter = STARTER_JOURNEYS.find(s => s.key === journey.starterKey);
  if (!starter || starter.days.length !== journey.days.length) return journey;
  const samePassages = journey.days.every((day, i) => {
    const s = starter.days[i];
    return s.bookId === day.bookId && s.chapter === day.chapter &&
      s.verseStart === day.verseStart && (s.verseEnd ?? undefined) === (day.verseEnd ?? undefined);
  });
  if (!samePassages) return journey;

  let changed = false;
  const days = journey.days.map((day, i) => {
    const s = starter.days[i];
    const next: JourneyDay = { ...day };
    for (const key of AUTHORED_KEYS) {
      const value = s[key];
      if (value == null) continue;
      if (next[key] !== value) {
        next[key] = value;
        changed = true;
      }
    }
    // Readings are a list; compare by content, not identity.
    const readings = s.readings;
    if (readings && JSON.stringify(next.readings ?? null) !== JSON.stringify(readings)) {
      next.readings = readings.map(r => ({ ...r }));
      changed = true;
    }
    return changed ? next : day;
  });
  if (!changed) return journey;
  return {
    ...journey,
    title: starter.title,
    subtitle: starter.subtitle,
    days,
  };
}

export function refreshStarterContent(state: JourneyState): JourneyState {
  const active = state.active ? refreshStarterJourney(state.active) : null;
  let historyChanged = false;
  const history = state.history.map(journey => {
    const next = refreshStarterJourney(journey);
    if (next !== journey) historyChanged = true;
    return next;
  });
  if (active === state.active && !historyChanged) return state;
  return { ...state, active, history: historyChanged ? history : state.history };
}
