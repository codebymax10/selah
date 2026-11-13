import type { Journey, JourneyState } from './types';

// Paused journeys: the ones a reader set aside unfinished by switching to
// another (Mark paused for a short plan, a short plan paused to go back to
// Mark). Switching never throws progress away; picking a paused journey again
// resumes it. Pure helpers (no app imports) so sync and tests can use them.

/** Enough for every starter plus a few custom plans; the oldest drop off. */
export const MAX_PAUSED = 12;

// One shared empty list, so "nothing paused" keeps the same identity across
// saves and memoized consumers (the road) don't rebuild for no change.
const NONE: Journey[] = [];

export function pausedOf(state: Pick<JourneyState, 'paused'>): Journey[] {
  return Array.isArray(state.paused) ? state.paused : NONE;
}

/** The state with this paused list, leaving the key out when it is empty. */
export function withPaused<S extends JourneyState>(state: S, paused: Journey[]): S {
  const next = { ...state };
  delete next.paused;
  return (paused.length ? { ...next, paused } : next) as S;
}

/**
 * Make `journey` the active one. The journey it replaces is paused (newest
 * first), and `journey` leaves the paused list if it was there. A starter
 * keeps one paused copy: pausing a newer copy of the same starter replaces the
 * older one.
 */
export function activateJourney(
  state: JourneyState,
  journey: Journey,
): Pick<JourneyState, 'active' | 'paused'> {
  let paused = pausedOf(state).filter(j => j.id !== journey.id);
  const previous = state.active;
  if (previous && previous.id !== journey.id) {
    paused = [
      previous,
      ...paused.filter(j => j.id !== previous.id && !(previous.starterKey && j.starterKey === previous.starterKey)),
    ];
  }
  return { active: journey, paused: paused.slice(0, MAX_PAUSED) };
}

/** The paused copy of a starter, if the reader set one aside. */
export function findPausedStarter(state: JourneyState, starterKey: string): Journey | null {
  return pausedOf(state).find(j => j.starterKey === starterKey) ?? null;
}
