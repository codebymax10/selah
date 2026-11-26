import { STARTER_CONTENT_VERSION, STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import type { Journey, JourneyDay, JourneyState } from './types';

// Starter journeys copy their authored text into the plan at creation, so a
// reader mid-plan when the starter is rewritten would keep the old chapters
// forever. This re-syncs the AUTHORED fields (theme, hook, chapter, pause) of a
// starter-built journey to the current starter, day by day, and leaves every
// reader-owned field (completion, reflection, prayer) untouched. Pure and
// idempotent: returns the same object when nothing differs, so callers can
// compare by identity to decide whether to persist.
//
// A changed reading path can replace an untouched plan. Once the reader has
// interacted with it, preserve that edition so responses and progress never
// become attached to different Scripture.

const AUTHORED_KEYS = ['theme', 'hook', 'explanation', 'recap', 'intro', 'ask'] as const;
// Optional authored text: removing it from the catalogue removes the saved copy.
const OPTIONAL_KEYS: ReadonlySet<string> = new Set(['hook', 'recap', 'intro', 'ask']);

export function refreshStarterJourney(journey: Journey): Journey {
  if (!journey.starterKey || (journey.starterRefreshVersion ?? 0) >= STARTER_CONTENT_VERSION) return journey;
  const checked = { ...journey, starterRefreshVersion: STARTER_CONTENT_VERSION };
  const catalogue = STARTER_JOURNEYS.find(s => s.key === journey.starterKey);
  if (!catalogue) return checked;
  // A plan under way on an earlier edition (Mark's whole-chapter Day 1) stays
  // on it: refresh its text against that edition, never swap its days.
  const hasActivity = journey.completedAt != null || journey.days.some(day =>
    day.completed || day.completedAt != null || day.reflection != null ||
    day.prayer != null || (day.readDone?.length ?? 0) > 0,
  );
  const earlier = hasActivity
    ? catalogue.earlierEditions?.find(days => days.length > 0 && journey.days.every((day, i) => {
      const s = days[i];
      return s != null && s.bookId === day.bookId && s.chapter === day.chapter &&
        s.verseStart === day.verseStart && (s.verseEnd ?? undefined) === (day.verseEnd ?? undefined);
    }))
    : undefined;
  const starter = earlier ? { ...catalogue, days: earlier } : catalogue;
  // A book journey is written in instalments: when the catalogue gains days,
  // an unfinished plan whose days match the catalogue's first ones gains the
  // new days too, so a reader mid-book never hits a dead end.
  const grows = starter.format === 'book' && journey.completedAt == null &&
    starter.days.length > journey.days.length;
  if (starter.days.length !== journey.days.length && !grows) return checked;
  const samePassages = journey.days.every((day, i) => {
    const s = starter.days[i];
    return s.bookId === day.bookId && s.chapter === day.chapter &&
      s.verseStart === day.verseStart && (s.verseEnd ?? undefined) === (day.verseEnd ?? undefined);
  });
  if (!samePassages) {
    if (hasActivity) return checked;
    return {
      ...checked,
      // Sync combines days by journey ID and index. A different reading path
      // must have its own identity, including when an older app is still open.
      // Deterministic so devices upgrading the same untouched plan agree.
      id: `${journey.id}:devotional-2026-09`,
      title: starter.title,
      subtitle: starter.subtitle,
      days: starter.days.map((day, index) => ({
        ...day,
        ...(day.readings ? { readings: day.readings.map(reading => ({ ...reading })) } : {}),
        index,
        completed: false,
      })),
    };
  }

  let changed = journey.title !== starter.title || journey.subtitle !== starter.subtitle;
  const days = journey.days.map((day, i) => {
    const s = starter.days[i];
    const next: JourneyDay = { ...day };
    for (const key of AUTHORED_KEYS) {
      const value = s[key];
      if (value == null) {
        // Hooks and a book day's recap/intro are optional; removing one from
        // the catalogue must also remove the saved copy. Themes and bundled
        // devotionals remain required.
        if (OPTIONAL_KEYS.has(key) && key in next) {
          delete next[key];
          changed = true;
        }
        continue;
      }
      if (next[key] !== value) {
        next[key] = value;
        changed = true;
      }
    }
    // Readings and marks are lists; compare by content, not identity.
    const readings = s.readings;
    if (JSON.stringify(next.readings ?? null) !== JSON.stringify(readings ?? null)) {
      if (readings) next.readings = readings.map(r => ({ ...r }));
      else delete next.readings;
      changed = true;
    }
    // The closing question was removed from every starter; clear a leftover.
    if (next.pause != null) {
      delete next.pause;
      changed = true;
    }
    const marks = s.marks;
    if (JSON.stringify(next.marks ?? null) !== JSON.stringify(marks ?? null)) {
      if (marks) next.marks = marks.map(m => ({ ...m }));
      else delete next.marks;
      changed = true;
    }
    return changed ? next : day;
  });
  const added: JourneyDay[] = starter.days.slice(journey.days.length).map((d, k) => ({
    theme: d.theme,
    hook: d.hook,
    bookId: d.bookId,
    bookName: d.bookName,
    chapter: d.chapter,
    verseStart: d.verseStart,
    verseEnd: d.verseEnd,
    explanation: d.explanation,
    ...(d.recap ? { recap: d.recap } : {}),
    ...(d.intro ? { intro: d.intro } : {}),
    ...(d.ask ? { ask: d.ask } : {}),
    ...(d.marks ? { marks: d.marks.map(m => ({ ...m })) } : {}),
    ...(d.readings ? { readings: d.readings.map(r => ({ ...r })) } : {}),
    index: journey.days.length + k,
    completed: false,
  }));
  if (!changed && added.length === 0) return checked;
  return {
    ...checked,
    title: starter.title,
    subtitle: starter.subtitle,
    days: added.length ? [...days, ...added] : days,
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
  let pausedChanged = false;
  const paused = state.paused?.map(journey => {
    const next = refreshStarterJourney(journey);
    if (next !== journey) pausedChanged = true;
    return next;
  });
  if (active === state.active && !historyChanged && !pausedChanged) return state;
  return {
    ...state,
    active,
    history: historyChanged ? history : state.history,
    ...(pausedChanged ? { paused } : {}),
  };
}
