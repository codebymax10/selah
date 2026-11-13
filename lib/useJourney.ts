import { useLocalDataOwner } from '@/lib/useLocalDataOwner';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  readJourneyData,
  readTranslationData,
  subscribeLocalData,
  writeJourneyData,
} from '@/lib/localDataStore';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';
import {
  clearJourneyForSync,
  persistJourneyChange,
  reconcileJourney,
} from '@/lib/journeySync';
import { nextJourneyUpdatedAt } from '@/lib/journeySyncHelpers';
import { generateJourney } from '@/lib/journey/generateJourney';
import { reviseJourney } from '@/lib/journey/reviseJourney';
import { buildJourneyFromStarter, isBookJourney } from '@/constants/StarterJourneys';
import { activateJourney, findPausedStarter, pausedOf, withPaused } from '@/lib/journey/pausedJourneys';
import { refreshStarterContent } from '@/lib/journey/refreshStarterContent';
import {
  EMPTY_JOURNEY_STATE,
  isJourneyComplete,
  passageReadKey,
  type JourneyDayTarget,
  type Journey,
  type JourneyState,
} from '@/lib/journey/types';
import { useAuth } from '@/lib/AuthContext';
import { setPersonProperties, track } from '@/lib/analytics';

// Account-scope transitions prime this before screens mount, so Home's hero
// card starts with its final state instead of briefly rendering the loading or
// empty invitation while AsyncStorage resolves.
let snapshot: JourneyState | null = null;

export async function primeJourneySnapshot(): Promise<void> {
  snapshot = await readJourneyData();
}

// Save a day's devotional after the screen that asked for it has gone (the
// reader backed out while it was still being written). The hook's persist is
// tied to a mounted screen, so without this a finished — and already billed —
// devotional was dropped and generated again on the next open. Only lands if
// the same account scope is still active and the same journey/day/passage is
// still the target and has no explanation yet.
export async function saveDayExplanationDetached(
  target: JourneyDayTarget,
  explanation: string,
  ctx: { owner: () => boolean; userId: string | null; isSignedIn: boolean },
): Promise<boolean> {
  if (!ctx.owner()) return false;
  const disk = await readJourneyData();
  if (!ctx.owner()) return false;
  const current = snapshot && snapshot.updatedAt >= disk.updatedAt ? snapshot : disk;
  const active = current.active;
  const day = active?.days.find(d => d.index === target.dayIndex);
  if (!active || !day || active.id !== target.journeyId || passageReadKey(day) !== target.passageKey) return false;
  if (day.explanation) return false;
  const next: JourneyState = refreshStarterContent({
    ...current,
    active: { ...active, days: active.days.map(d => (d.index === target.dayIndex ? { ...d, explanation } : d)) },
    version: 1,
    updatedAt: nextJourneyUpdatedAt(current.updatedAt),
  });
  snapshot = next;
  await (ctx.userId && ctx.isSignedIn ? persistJourneyChange(ctx.userId, next) : writeJourneyData(next, true));
  return true;
}

// A journey set aside unfinished (an active journey is never finished: the
// last completed day moves it into history). 'paused' = another journey took
// its place and it waits in `paused`; 'left' = the reader dropped it.
function trackLeft(active: Journey | null, reason: 'left' | 'paused', nextId?: string) {
  if (!active || active.id === nextId) return;
  track('journey_left', {
    day_count: active.days.length,
    days_done: active.days.filter(d => d.completed).length,
    journey_type: active.starterKey ? 'starter' : 'custom',
    starter_key: active.starterKey ?? null,
    reason,
  });
}

function trackResumed(journey: Journey) {
  const daysDone = journey.days.filter(d => d.completed).length;
  track('journey_resumed', {
    day_count: journey.days.length,
    days_done: daysDone,
    journey_type: journey.starterKey ? 'starter' : 'custom',
    starter_key: journey.starterKey ?? null,
  });
  setPersonProperties({ journey_key: journey.starterKey ?? 'custom', journey_days_done: daysDone });
}

/** The big road's journey to come back to: the most recently paused book. */
function pausedBook(state: JourneyState): Journey | null {
  return pausedOf(state).find(j => isBookJourney(j)) ?? null;
}

export function useJourney() {
  const { user, isSignedIn } = useAuth();
  const isCurrent = useLocalDataOwner();
  const initial = snapshot ?? EMPTY_JOURNEY_STATE;
  const stateRef = useRef<JourneyState>(initial);
  const [active, setActive] = useState<Journey | null>(initial.active);
  const [history, setHistory] = useState<Journey[]>(initial.history);
  const [paused, setPaused] = useState<Journey[]>(pausedOf(initial));
  const [loading, setLoading] = useState(snapshot === null);

  const latestState = useCallback(() => snapshot && snapshot.updatedAt >= stateRef.current.updatedAt
    ? snapshot : stateRef.current, []);

  const apply = useCallback((raw: JourneyState) => {
    if (!isCurrent()) return;
    // Another mounted hook may have saved while this disk read was pending.
    // Adopt the newest snapshot, including for subscription-driven refreshes.
    const current = snapshot && snapshot.updatedAt > stateRef.current.updatedAt
      ? snapshot : stateRef.current;
    const next = refreshStarterContent(raw.updatedAt >= current.updatedAt ? raw : current);
    snapshot = next;
    stateRef.current = next;
    setActive(next.active);
    setHistory(next.history);
    setPaused(pausedOf(next));
  }, [isCurrent]);

  // Write locally + schedule a debounced remote push. Stamps updatedAt so the
  // synced copy can be reconciled by last-write-wins.
  const persist = useCallback((patch: Partial<JourneyState>, sync = true) => {
    if (!isCurrent()) return;
    const current = latestState();
    const merged: JourneyState = {
      ...current,
      ...patch,
      version: 1,
      updatedAt: nextJourneyUpdatedAt(current.updatedAt),
    };
    const next: JourneyState = refreshStarterContent(withPaused(merged, pausedOf(merged)));
    apply(next);
    // notify=true so any other mounted useJourney (e.g. Home while the day
    // screen mutates) re-reads and stays in sync. Subscribers only read, so
    // there's no write loop.
    const write = sync && user && isSignedIn
      ? persistJourneyChange(user.id, next)
      : writeJourneyData(next, true);
    write.catch(error => console.warn('[journey] local persistence failed', error));
    return next;
  }, [apply, isCurrent, latestState, user, isSignedIn]);

  const refresh = useCallback(async () => {
    apply(await readJourneyData());
    setLoading(false);
  }, [apply]);

  // Hydrate locally, then reconcile with the remote copy (newest wins).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await readJourneyData();
      if (cancelled || !isCurrent()) return;
      // The module snapshot may already be AHEAD of storage: a write from
      // another mounted hook (the reader ticking a passage right before this
      // screen mounted) sits in the per-user storage queue for a moment. Never
      // let a stale read roll that back — same rule as the reconcile below.
      const acceptsLocal = local.updatedAt >= Math.max(stateRef.current.updatedAt, snapshot?.updatedAt ?? 0);
      apply(local);
      setLoading(false);
      // Stored text that a starter rewrite has superseded is written back once,
      // so the on-device notification scheduler (which reads storage directly)
      // and the synced copy carry the new chapters too.
      // Never migrate a rejected disk read: that would stamp stale progress
      // with a new revision. apply() has already refreshed the accepted state.
      if (acceptsLocal && refreshStarterContent(local) !== local) persist({});
      if (user && isSignedIn) {
        try {
          const reconciled = await reconcileJourney(user.id);
          // Reconciliation reads storage again after its network work. A mutation
          // made after that still has a strictly newer revision and must stay on
          // screen until the durable follow-up pass merges it.
          if (!cancelled && reconciled.updatedAt >= stateRef.current.updatedAt) {
            apply(reconciled);
          }
        } catch (error) {
          console.warn('[journey] reconciliation failed', error);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [apply, persist, isCurrent, user, isSignedIn]);

  useEffect(() => subscribeLocalData('journey', refresh), [refresh]);

  // Build a custom journey from the saved profile + a free-text focus, WITHOUT
  // persisting it — so the create screen can reveal the plan before committing.
  // Throws on failure for the caller to surface.
  const buildCustom = useCallback(async (opts?: { focus?: string; previousTitle?: string }) => {
    const profile = await readOnboardingProfile();
    if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
    const translation = await readTranslationData();
    return generateJourney({ profile, translation, focus: opts?.focus, previousTitle: opts?.previousTitle });
  }, []);

  // Revise an already-previewed custom journey from a free-text instruction,
  // WITHOUT persisting it — the create screen swaps the preview for the result.
  const reviseCustom = useCallback(
    async (opts: { journey: Journey; instruction: string; focus?: string }) => {
      const profile = await readOnboardingProfile();
      if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
      const translation = await readTranslationData();
      return reviseJourney({
        profile,
        translation,
        journey: opts.journey,
        instruction: opts.instruction,
        focus: opts.focus,
      });
    },
    [],
  );

  // Make a journey the active one. Replaces any current journey (single-hero
  // model); an incomplete previous journey is dropped (not archived).
  // The journey it replaces is paused, never dropped: picking it again resumes it.
  const commit = useCallback((journey: Journey) => {
    const current = latestState();
    trackLeft(current.active, 'paused', journey.id);
    persist(activateJourney(current, journey));
  }, [latestState, persist]);

  // Make a pre-authored starter the active journey (instant, offline). A copy
  // the reader paused earlier is resumed with its progress instead of starting
  // over; `resumed` tells the caller which happened.
  const startStarter = useCallback(async (starterKey: string) => {
    const before = latestState();
    if (before.active?.starterKey === starterKey) return { journey: before.active, resumed: true };
    const pausedCopy = findPausedStarter(before, starterKey);
    const journey = pausedCopy ?? buildJourneyFromStarter(
      starterKey,
      await readTranslationData(),
      await readOnboardingProfile(),
    );
    const current = latestState();
    trackLeft(current.active, 'paused', journey.id);
    if (pausedCopy) trackResumed(pausedCopy);
    persist(activateJourney(current, journey));
    return { journey, resumed: pausedCopy != null };
  }, [latestState, persist]);

  /** Bring a paused journey back as the active one (the current one pauses). */
  const resume = useCallback((journeyId: string) => {
    const current = latestState();
    const journey = pausedOf(current).find(j => j.id === journeyId);
    if (!journey) return null;
    trackLeft(current.active, 'paused', journey.id);
    trackResumed(journey);
    persist(activateJourney(current, journey));
    return journey;
  }, [latestState, persist]);

  /**
   * Back to the big road from a short or custom plan: the plan pauses and the
   * book the reader paused comes back, or the road opens where it starts.
   */
  const switchToRoad = useCallback(() => {
    const current = latestState();
    if (!current.active || isBookJourney(current.active)) return;
    const book = pausedBook(current);
    trackLeft(current.active, 'paused', book?.id);
    if (book) {
      trackResumed(book);
      persist(activateJourney(current, book));
      return;
    }
    persist({ active: null, paused: [current.active, ...pausedOf(current)] });
    setPersonProperties({ journey_key: 'none', journey_days_done: 0 });
  }, [latestState, persist]);

  // Build + commit in one step (kept for callers that don't need a preview).
  const generate = useCallback(async (opts?: { focus?: string; previousTitle?: string }) => {
    const journey = await buildCustom(opts);
    commit(journey);
    return journey;
  }, [buildCustom, commit]);

  // Discard the current journey and build a new one (the "not feeling this" path).
  const regenerate = useCallback(async () => {
    const previousTitle = stateRef.current.active?.title;
    return generate({ previousTitle });
  }, [generate]);

  // Leave the active journey (its progress goes). Leaving a short or custom
  // plan brings back the book the reader paused for it.
  const discardActive = useCallback(() => {
    const current = latestState();
    const leaving = current.active;
    trackLeft(leaving, 'left');
    const book = leaving && !isBookJourney(leaving) ? pausedBook(current) : null;
    if (book) {
      trackResumed(book);
      persist({ active: book, paused: pausedOf(current).filter(j => j.id !== book.id) });
      return;
    }
    setPersonProperties({ journey_key: 'none', journey_days_done: 0 });
    persist({ active: null });
  }, [latestState, persist]);

  const patchActiveDay = useCallback(
    (index: number, patch: Partial<Journey['days'][number]>, target?: JourneyDayTarget) => {
      if (!isCurrent()) return false;
      const current = latestState().active;
      const day = current?.days.find(d => d.index === index);
      if (!current || !day) return false;
      if (target && (current.id !== target.journeyId || passageReadKey(day) !== target.passageKey)) return false;
      const days = current.days.map(d => (d.index === index ? { ...d, ...patch } : d));
      persist({ active: { ...current, days } });
      return true;
    },
    [isCurrent, latestState, persist],
  );

  // Mark a day done. When the last day completes, the journey graduates into
  // history and the hero card opens up for the next one.
  const markDayComplete = useCallback((index: number) => {
    const current = stateRef.current.active;
    if (!current) return;
    const days = current.days.map(d =>
      d.index === index ? { ...d, completed: true, completedAt: Date.now() } : d,
    );
    const updated: Journey = { ...current, days };
    if (isJourneyComplete(updated)) {
      const finished: Journey = { ...updated, completedAt: Date.now() };
      // A finished short or custom plan hands Home back to the big road: the
      // book the reader paused for it resumes where they left it.
      const state = stateRef.current;
      const book = isBookJourney(finished) ? null : pausedBook(state);
      persist({
        active: book,
        history: [finished, ...state.history],
        paused: book ? pausedOf(state).filter(j => j.id !== book.id) : pausedOf(state),
      });
    } else {
      persist({ active: updated });
    }
  }, [persist]);

  const setDayExplanation = useCallback((target: JourneyDayTarget, explanation: string) => {
    return patchActiveDay(target.dayIndex, { explanation }, target);
  }, [patchActiveDay]);

  const markDayPassageRead = useCallback((target: JourneyDayTarget) => {
    if (!isCurrent()) return false;
    const current = latestState().active;
    const day = current?.days.find(d => d.index === target.dayIndex);
    if (!current || current.id !== target.journeyId || !day || day.readDone?.includes(target.passageKey)) return false;
    if (![day, ...(day.readings ?? [])].some(p => passageReadKey(p) === target.passageKey)) return false;
    return patchActiveDay(target.dayIndex, { readDone: [...(day.readDone ?? []), target.passageKey] });
  }, [isCurrent, latestState, patchActiveDay]);

  const setDayPrayer = useCallback((index: number, prayer: string) => {
    patchActiveDay(index, { prayer });
  }, [patchActiveDay]);

  const saveDayReflection = useCallback(
    (index: number, questions: string[], answers: string[], response?: string) => {
      patchActiveDay(index, { reflection: { questions, answers, response } });
    },
    [patchActiveDay],
  );

  const clearAll = useCallback(() => {
    if (!isCurrent()) return;
    // No `paused` key: clearing drops paused journeys too.
    const cleared: JourneyState = {
      version: 1,
      active: null,
      history: [],
      updatedAt: nextJourneyUpdatedAt(stateRef.current.updatedAt),
    };
    apply(cleared);
    const write = user && isSignedIn
      ? clearJourneyForSync(user.id, cleared)
      : writeJourneyData(cleared, true);
    write.catch(error => console.warn('[journey] clear persistence failed', error));
  }, [apply, isCurrent, user, isSignedIn]);

  return {
    active,
    history,
    paused,
    loading,
    generate,
    buildCustom,
    reviseCustom,
    commit,
    startStarter,
    regenerate,
    discardActive,
    resume,
    switchToRoad,
    markDayComplete,
    setDayExplanation,
    setDayPrayer,
    markDayPassageRead,
    saveDayReflection,
    refresh,
    clearAll,
  };
}
